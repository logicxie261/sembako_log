import React, {useCallback, useEffect, useState} from 'react';
import {CheckCircle2, Clock, Database, Users, X} from 'lucide-react';
import {
  DeleteModal,
  LightboxModal,
  ManageDataModal,
  NameImportModal,
} from './components/Modals';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {RecipientForm} from './components/RecipientForm';
import {RecipientTable} from './components/RecipientTable';
import type {FilterMode, RecipientRecord, RecipientStatus, ToastMessage} from './types';
import {exportRecipientsToExcel} from './utils/exportExcel';
import {
  MAX_IMPORT_RECORDS,
  clearAllPhotosFromDB,
  clearAllRecordsFromDB,
  deleteRecordFromDB,
  ensurePersistentStorage,
  generateRecordId,
  initLocalDatabase,
  loadAllRecipients,
  markBackupTimestamp,
  markSeedLoaded,
  restoreStarterNamesMissing,
  sanitizeRecord,
  saveRecordToDB,
  seedInitialRecipientsIfNeeded,
  shouldRemindBackup,
} from './utils/storage';

export default function App() {
  const [recipients, setRecipients] = useState<RecipientRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingRecord, setEditingRecord] = useState<RecipientRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecipientRecord | null>(null);
  const [lightboxData, setLightboxData] = useState<{
    src: string;
    title: string;
    caption: string;
  } | null>(null);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [isNameImportOpen, setIsNameImportOpen] = useState(false);
  const [excelProgress, setExcelProgress] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [focusNameSignal, setFocusNameSignal] = useState(0);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, {id, message, type}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const reloadRecords = useCallback(async () => {
    const data = await loadAllRecipients();
    setRecipients(data);
    return data;
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        await initLocalDatabase();
        let data = await loadAllRecipients();
        const seededCount = await seedInitialRecipientsIfNeeded(data);
        if (seededCount > 0) {
          data = await loadAllRecipients();
          if (active) {
            showToast(`Daftar awal berhasil dimuat: ${seededCount} nama penerima.`, 'success');
          }
        }
        if (active) {
          setRecipients(data);
          setIsLoaded(true);
          void ensurePersistentStorage();

          if (shouldRemindBackup(data.length)) {
            window.setTimeout(() => {
              showToast(
                'Sudah lama tidak mencadangkan data. Buka Cadangkan Data untuk menyimpan backup lokal.',
                'info'
              );
            }, 6000);
          }

          const params = new URLSearchParams(window.location.search);
          if (params.get('action') === 'add') {
            setFocusNameSignal((n) => n + 1);
          }
        }
      } catch {
        if (active) {
          setIsLoaded(true);
          showToast('Gagal mengakses penyimpanan lokal browser.', 'error');
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [showToast]);

  const handleSaveRecipient = async (payload: {
    id?: string;
    name: string;
    note: string;
    status: RecipientStatus;
    photo: string;
  }) => {
    const now = Date.now();
    if (payload.id) {
      const existing = recipients.find((item) => item.id === payload.id);
      if (existing) {
        await saveRecordToDB({
          ...existing,
          name: payload.name,
          note: payload.note,
          status: payload.status,
          photo: payload.photo,
          updatedAt: now,
        });
        showToast(`Data "${payload.name}" berhasil diperbarui.`, 'success');
      }
      setEditingRecord(null);
    } else {
      await saveRecordToDB({
        id: generateRecordId(),
        name: payload.name,
        note: payload.note,
        status: payload.status,
        photo: payload.photo,
        createdAt: now,
        updatedAt: now,
      });
      showToast(`"${payload.name}" berhasil ditambahkan ke daftar.`, 'success');
    }

    await reloadRecords();
    void ensurePersistentStorage();
  };

  const handleToggleStatus = async (id: string) => {
    const item = recipients.find((r) => r.id === id);
    if (!item) return;

    const newStatus: RecipientStatus = item.status === 'sudah' ? 'belum' : 'sudah';
    await saveRecordToDB({
      ...item,
      status: newStatus,
      updatedAt: Date.now(),
    });
    await reloadRecords();
    showToast(
      newStatus === 'sudah'
        ? `Status "${item.name}" diubah menjadi Sudah Diterima.`
        : `Status "${item.name}" diubah menjadi Belum Diterima.`,
      'info'
    );
  };

  const handleEditRecord = (record: RecipientRecord) => {
    setEditingRecord(record);
    document.getElementById('input-data')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const deletedId = deleteTarget.id;
    await deleteRecordFromDB(deletedId);
    if (editingRecord?.id === deletedId) {
      setEditingRecord(null);
    }
    setDeleteTarget(null);
    await reloadRecords();
    showToast('Data penerima telah dihapus.', 'info');
  };

  const handleExportExcel = async () => {
    if (recipients.length === 0) {
      showToast('Belum ada data untuk diekspor ke Excel.', 'error');
      return;
    }

    const photoCount = recipients.filter((item) => Boolean(item.photo)).length;
    showToast(
      photoCount > 0
        ? `Menyiapkan Excel dengan ${photoCount} foto. Mohon tunggu...`
        : 'Menyiapkan file Excel...',
      'info'
    );

    try {
      const result = await exportRecipientsToExcel(recipients, (label) => setExcelProgress(label));
      if (result.usedBasicFallback) {
        showToast('File Excel berhasil diunduh (tanpa gambar).', 'info');
      } else if (result.photoFail > 0) {
        showToast(
          `File Excel diunduh. ${result.photoOk} foto berhasil dimasukkan, ${result.photoFail} foto gagal.`,
          'info'
        );
      } else if (result.photoOk > 0) {
        showToast(`File Excel berhasil diunduh dengan ${result.photoOk} foto dokumentasi!`, 'success');
      } else {
        showToast('File Excel berhasil diunduh.', 'success');
      }
    } catch {
      showToast('Gagal membuat file Excel. Coba ulangi beberapa saat lagi.', 'error');
    } finally {
      setExcelProgress(null);
    }
  };

  const handlePrintReport = () => {
    if (recipients.length === 0) {
      showToast('Belum ada data untuk dicetak.', 'error');
      return;
    }
    window.print();
  };

  const handleCopyWhatsApp = () => {
    if (recipients.length === 0) {
      showToast('Belum ada data untuk disalin.', 'error');
      return;
    }

    const total = recipients.length;
    const received = recipients.filter((r) => r.status === 'sudah').length;
    const pending = total - received;
    const dateStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    let text = `*LAPORAN DATA PENERIMA SEMBAKO*\n`;
    text += `Tanggal: ${dateStr}\n`;
    text += `Total: ${total} | Sudah: ${received} | Belum: ${pending}\n`;
    text += `--------------------------------\n\n`;

    recipients.forEach((item, idx) => {
      const statusIcon = item.status === 'sudah' ? '✅' : '⏳';
      const photoIcon = item.photo ? '📷' : '';
      text += `${idx + 1}. *${item.name}* ${statusIcon} ${photoIcon}\n`;
      if (item.note) {
        text += `   Catatan: ${item.note.replace(/\n/g, ' ')}\n`;
      }
    });

    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);

    showToast('Ringkasan daftar berhasil disalin! Siap ditempel ke WhatsApp.', 'success');
  };

  const handleExportBackup = () => {
    if (recipients.length === 0) {
      showToast('Tidak ada data untuk dicadangkan.', 'error');
      return;
    }
    const payload = {
      app: 'DataPenerimaSembako',
      exportedAt: new Date().toISOString(),
      count: recipients.length,
      data: recipients,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_Sembako_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    markBackupTimestamp();
    showToast('File cadangan (.json) berhasil diunduh.', 'success');
  };

  const handleImportBackupFile = async (file: File) => {
    if (file.size > 150 * 1024 * 1024) {
      showToast('File backup terlalu besar (maksimal 150 MB).', 'error');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const records = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && 'data' in parsed
          ? (parsed as {data: unknown}).data
          : null;

      if (!Array.isArray(records)) {
        throw new Error('Format file backup tidak valid');
      }
      if (records.length > MAX_IMPORT_RECORDS) {
        throw new Error('Jumlah data dalam backup terlalu banyak');
      }

      let importedCount = 0;
      let skippedCount = 0;
      for (const item of records) {
        const clean = sanitizeRecord(item);
        if (!clean) {
          skippedCount++;
          continue;
        }
        await saveRecordToDB(clean);
        importedCount++;
      }

      await reloadRecords();
      setIsManageOpen(false);
      void ensurePersistentStorage();
      const skippedText =
        skippedCount > 0 ? `, ${skippedCount} dilewati karena tidak valid` : '';
      showToast(
        `${importedCount} data berhasil dipulihkan${skippedText}.`,
        importedCount > 0 ? 'success' : 'info'
      );
    } catch {
      showToast('Gagal memulihkan file: format JSON tidak sesuai.', 'error');
    }
  };

  const handleImportNamesText = async (rawText: string) => {
    const cleanLine = (line: string) =>
      line
        .replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, '')
        .replace(/\s+/g, ' ')
        .trim();

    const rawNames = rawText.split(/\r?\n/).map(cleanLine).filter(Boolean);
    if (rawNames.length === 0) {
      showToast('Tempelkan daftar nama terlebih dahulu.', 'error');
      return;
    }

    const existing = new Set(recipients.map((r) => r.name.trim().toLowerCase()));
    const seen = new Set<string>();
    const added: string[] = [];

    for (const candidate of rawNames) {
      const key = candidate.toLowerCase();
      if (candidate.length > 120 || seen.has(key) || existing.has(key)) continue;
      seen.add(key);
      added.push(candidate);
      if (added.length >= 500) break;
    }

    if (added.length === 0) {
      showToast('Semua nama sudah ada di daftar.', 'info');
      setIsNameImportOpen(false);
      return;
    }

    const base = Date.now();
    for (let i = 0; i < added.length; i++) {
      await saveRecordToDB({
        id: `${generateRecordId()}_${i}`,
        name: added[i],
        note: '',
        status: 'belum',
        photo: '',
        createdAt: base + i,
        updatedAt: base + i,
        seeded: true,
      });
    }

    markSeedLoaded();
    await reloadRecords();
    setIsNameImportOpen(false);
    const skipped = rawNames.length - added.length;
    showToast(
      `${added.length} nama berhasil ditambahkan${skipped > 0 ? `, ${skipped} dilewati karena sudah ada` : ''}.`,
      'success'
    );
  };

  const handleRestoreStarterNames = async () => {
    const addedCount = await restoreStarterNamesMissing(recipients);
    await reloadRecords();
    setIsManageOpen(false);
    if (addedCount > 0) {
      showToast(`${addedCount} nama dari daftar 50 nama awal berhasil ditambahkan.`, 'success');
    } else {
      showToast('Seluruh 50 nama awal sudah terdaftar di perangkat ini.', 'info');
    }
  };

  const handleClearAllPhotos = async () => {
    try {
      const clearedCount = await clearAllPhotosFromDB();
      if (clearedCount === 0) {
        setIsManageOpen(false);
        showToast('Tidak ada foto dokumentasi untuk dihapus.', 'info');
        return;
      }
      setEditingRecord((prev) => (prev && prev.photo ? {...prev, photo: ''} : prev));
      setLightboxData(null);
      await reloadRecords();
      setIsManageOpen(false);
      showToast(
        `${clearedCount} foto dokumentasi berhasil dihapus. Nama, catatan, dan status tetap aman.`,
        'success'
      );
    } catch {
      showToast('Gagal menghapus foto dari penyimpanan lokal browser.', 'error');
    }
  };

  const handleResetAll = async () => {
    await clearAllRecordsFromDB();
    markSeedLoaded();
    setEditingRecord(null);
    await reloadRecords();
    setIsManageOpen(false);
    showToast('Seluruh data penerima berhasil dihapus bersih.', 'info');
  };

  const totalCount = recipients.length;
  const receivedCount = recipients.filter((r) => r.status === 'sudah').length;
  const pendingCount = totalCount - receivedCount;
  const photoCount = recipients.filter((r) => Boolean(r.photo)).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#ringkasan"
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Sembako Warga
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#ringkasan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ringkasan
            </a>
            <a
              href="#input-data"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Input Data
            </a>
            <a
              href="#daftar-penerima"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daftar Penerima
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setIsManageOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Database className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Cadangkan Data</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Ringkasan Penyaluran */}
        <section id="ringkasan" className="space-y-3 no-print">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
                Pencatatan Data Penerima Sembako
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                <span>Penyimpanan lokal browser</span>
                <span aria-hidden="true">·</span>
                <span>Privasi terjaga tanpa server</span>
                <span aria-hidden="true">·</span>
                <span>Siap digunakan offline</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-600 mb-2">
                <span className="text-xs sm:text-sm font-semibold">Total Daftar</span>
                <Users className="w-4 h-4 text-slate-400 hidden sm:block" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
                {isLoaded ? totalCount : '—'}
              </p>
              <span className="text-[11px] sm:text-xs text-slate-500 mt-1">Penerima terdaftar</span>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200 flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-800 mb-2">
                <span className="text-xs sm:text-sm font-semibold">Tersalurkan</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 hidden sm:block" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 font-mono tabular-nums">
                {isLoaded ? receivedCount : '—'}
              </p>
              <span className="text-[11px] sm:text-xs text-emerald-700 mt-1">Sudah menerima</span>
            </div>

            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200 flex flex-col justify-between">
              <div className="flex items-center justify-between text-amber-800 mb-2">
                <span className="text-xs sm:text-sm font-semibold">Belum</span>
                <Clock className="w-4 h-4 text-amber-600 hidden sm:block" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 font-mono tabular-nums">
                {isLoaded ? pendingCount : '—'}
              </p>
              <span className="text-[11px] sm:text-xs text-amber-800 mt-1">Menunggu dibagi</span>
            </div>
          </div>
        </section>

        {/* Formulir Input Cepat */}
        <RecipientForm
          recipients={recipients}
          editingRecord={editingRecord}
          onSave={handleSaveRecipient}
          onCancelEdit={() => setEditingRecord(null)}
          onSelectEdit={handleEditRecord}
          onOpenLightbox={(src, title, caption) =>
            setLightboxData({src, title, caption: caption || 'Dokumentasi Foto'})
          }
          onToast={showToast}
          focusNameSignal={focusNameSignal}
        />

        {/* Tabel & Daftar Penerima */}
        <RecipientTable
          recipients={recipients}
          filter={filter}
          searchQuery={searchQuery}
          onFilterChange={setFilter}
          onSearchChange={setSearchQuery}
          onToggleStatus={(id) => void handleToggleStatus(id)}
          onEdit={handleEditRecord}
          onPromptDelete={(record) => setDeleteTarget(record)}
          onOpenLightbox={(record) =>
            setLightboxData({
              src: record.photo,
              title: record.name,
              caption: `${record.status === 'sudah' ? 'Sudah Diterima' : 'Belum Diterima'}${record.note ? ' · ' + record.note : ''}`,
            })
          }
          onExportExcel={handleExportExcel}
          onPrintReport={handlePrintReport}
          onCopyWhatsApp={handleCopyWhatsApp}
          onLoadStarterNames={handleRestoreStarterNames}
          excelProgress={excelProgress}
        />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            Sembako Warga · Seluruh data tersimpan hanya di browser lokal perangkat pengguna.
          </p>
          <button
            type="button"
            onClick={() => setIsManageOpen(true)}
            className="font-semibold text-emerald-700 hover:underline underline-offset-4"
          >
            Kelola Backup & Privasi
          </button>
        </div>
      </footer>

      {/* Modals & Offline / Toast UI */}
      <LightboxModal data={lightboxData} onClose={() => setLightboxData(null)} />
      <ManageDataModal
        open={isManageOpen}
        recordCount={recipients.length}
        photoCount={photoCount}
        onClose={() => setIsManageOpen(false)}
        onExportBackup={handleExportBackup}
        onImportBackupFile={handleImportBackupFile}
        onOpenNameImport={() => setIsNameImportOpen(true)}
        onRestoreStarterNames={handleRestoreStarterNames}
        onClearAllPhotos={handleClearAllPhotos}
        onResetAll={handleResetAll}
      />
      <NameImportModal
        open={isNameImportOpen}
        onClose={() => setIsNameImportOpen(false)}
        onImportText={handleImportNamesText}
      />
      <DeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
      <OfflineIndicator />

      {/* Toast Notifications */}
      <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print">
        {toasts.map((toast) => {
          const style =
            toast.type === 'success'
              ? 'bg-emerald-800 border-emerald-700'
              : toast.type === 'error'
                ? 'bg-rose-700 border-rose-600'
                : 'bg-slate-800 border-slate-700';
          return (
            <div
              key={toast.id}
              className={`${style} text-white px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 pointer-events-auto`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
                aria-label="Tutup notifikasi"
                className="text-white/75 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

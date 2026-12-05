import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  Image as ImageIcon,
  Pencil,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {FilterMode, RecipientRecord} from '../types';

interface RecipientTableProps {
  recipients: RecipientRecord[];
  filter: FilterMode;
  searchQuery: string;
  onFilterChange: (filter: FilterMode) => void;
  onSearchChange: (query: string) => void;
  onToggleStatus: (id: string) => void;
  onEdit: (record: RecipientRecord) => void;
  onPromptDelete: (record: RecipientRecord) => void;
  onOpenLightbox: (record: RecipientRecord) => void;
  onExportExcel: () => Promise<void>;
  onPrintReport: () => void;
  onCopyWhatsApp: () => void;
  onLoadStarterNames: () => Promise<void>;
  excelProgress: string | null;
}

function formatTimestamp(ts: number): string {
  if (!ts) return '-';
  const d = new Date(ts);
  return (
    d.toLocaleDateString('id-ID', {day: '2-digit', month: 'short'}) +
    ', ' +
    d.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})
  );
}

function formatPrintTimestamp(ts: number): string {
  if (!ts) return '-';
  return new Date(ts).toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RecipientTable: React.FC<RecipientTableProps> = ({
  recipients,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onToggleStatus,
  onEdit,
  onPromptDelete,
  onOpenLightbox,
  onExportExcel,
  onPrintReport,
  onCopyWhatsApp,
  onLoadStarterNames,
  excelProgress,
}) => {
  const [isExporting, setIsExporting] = useState(false);

  const numberById = useMemo(
    () => new Map(recipients.map((item, idx) => [item.id, idx + 1])),
    [recipients]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipients.filter((item) => {
      const matchStatus = filter === 'all' || item.status === filter;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q));
      return matchStatus && matchQuery;
    });
  }, [recipients, filter, searchQuery]);

  const total = recipients.length;
  const received = recipients.filter((r) => r.status === 'sudah').length;
  const pending = total - received;
  const totalPhotos = recipients.filter((r) => Boolean(r.photo)).length;
  const filterLabel =
    filter === 'sudah' ? 'Sudah Diterima' : filter === 'belum' ? 'Belum Diterima' : 'Semua Data';

  const printTimestamp = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleExcelClick = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await onExportExcel();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section
      id="daftar-penerima"
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden print-table-wrapper"
    >
      {/* Laporan Khusus Cetak / PDF (A4 Landscape, terpisah dari tampilan layar) */}
      <div className="print-only">
        <div className="pb-2.5 mb-3 border-b-2 border-emerald-800">
          <table className="w-full border-collapse">
            <tbody>
              <tr>
                <td className="align-bottom text-left pr-4">
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                    LAPORAN DATA PENERIMA SEMBAKO
                  </h1>
                  <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                    Dicetak: {printTimestamp} · Filter: {filterLabel}
                    {searchQuery.trim() ? ` · Pencarian: "${searchQuery.trim()}"` : ''}
                  </p>
                </td>
                <td className="align-bottom text-right">
                  <div className="inline-block text-[11px] tabular-nums border border-slate-300 rounded-md px-3 py-1.5 bg-slate-50 whitespace-nowrap">
                    Total: <strong className="text-slate-900">{total}</strong>
                    <span className="mx-2 text-slate-300">|</span>
                    Tersalurkan: <strong className="text-emerald-800">{received}</strong>
                    <span className="mx-2 text-slate-300">|</span>
                    Belum: <strong className="text-amber-800">{pending}</strong>
                    <span className="mx-2 text-slate-300">|</span>
                    Foto: <strong className="text-slate-900">{totalPhotos}</strong>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <table className="print-report-table text-left">
          <colgroup>
            <col style={{width: '5%'}} />
            <col style={{width: '20%'}} />
            <col style={{width: '23%'}} />
            <col style={{width: '14%'}} />
            <col style={{width: '24%'}} />
            <col style={{width: '14%'}} />
          </colgroup>
          <thead>
            <tr className="bg-emerald-50 text-slate-900 text-[11px] font-bold">
              <th className="py-2.5 px-2 text-center border border-slate-400 border-b-2 border-b-emerald-800">
                No
              </th>
              <th className="py-2.5 px-2.5 border border-slate-400 border-b-2 border-b-emerald-800">
                Nama Penerima
              </th>
              <th className="py-2.5 px-2 text-center border border-slate-400 border-b-2 border-b-emerald-800">
                Dokumentasi Foto
              </th>
              <th className="py-2.5 px-2 text-center border border-slate-400 border-b-2 border-b-emerald-800">
                Status Penyaluran
              </th>
              <th className="py-2.5 px-2.5 border border-slate-400 border-b-2 border-b-emerald-800">
                Catatan
              </th>
              <th className="py-2.5 px-2 text-center border border-slate-400 border-b-2 border-b-emerald-800">
                Waktu Pencatatan
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-300"
                >
                  Tidak ada data penerima yang cocok dengan filter atau kata kunci pencarian saat
                  ini.
                </td>
              </tr>
            ) : (
              filtered.map((item, idx) => {
                const isReceived = item.status === 'sudah';
                const displayNo = numberById.get(item.id) || idx + 1;
                const noteText = String(item.note || '').trim();
                return (
                  <tr
                    key={`print-${item.id}`}
                    className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                  >
                    <td className="py-2 px-1.5 text-center font-mono text-[11px] font-bold text-slate-700 border border-slate-300 tabular-nums">
                      {displayNo}
                    </td>
                    <td className="py-2 px-2.5 font-bold text-[11.5px] text-slate-900 leading-snug border border-slate-300">
                      {item.name}
                    </td>
                    <td className="py-2 px-2 text-center border border-slate-300">
                      {item.photo ? (
                        <div className="print-photo-frame">
                          <img
                            src={item.photo}
                            alt={`Foto ${item.name}`}
                            referrerPolicy="no-referrer"
                            className="print-photo"
                          />
                        </div>
                      ) : (
                        <span className="text-[11px] italic text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2 px-1.5 text-center border border-slate-300">
                      <span
                        className={`inline-block px-2 py-1 rounded text-[10px] font-bold border whitespace-nowrap ${
                          isReceived
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                            : 'bg-amber-50 text-amber-900 border-amber-400'
                        }`}
                      >
                        {isReceived ? 'Sudah Diterima' : 'Belum Diterima'}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-[11px] text-slate-700 whitespace-pre-line leading-relaxed border border-slate-300">
                      {noteText || '-'}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono text-[10px] text-slate-600 border border-slate-300 tabular-nums">
                      {formatPrintTimestamp(item.updatedAt || item.createdAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div className="mt-2.5 pt-2 border-t border-slate-200 text-[10px] text-slate-500 tabular-nums">
          <table className="w-full border-collapse">
            <tbody>
              <tr>
                <td className="text-left">
                  Sembako Warga · Dicetak langsung dari penyimpanan lokal browser.
                </td>
                <td className="text-right">
                  Menampilkan {filtered.length} dari {total} penerima
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Toolbar Pencarian, Filter & Ekspor */}
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 text-base sm:text-lg">
              Daftar Penerima Sembako
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ketuk status untuk mengubah langsung, atau klik foto untuk memperbesar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleExcelClick()}
              title="Ekspor ke Excel lengkap dengan foto dokumentasi"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-800 border border-emerald-200 rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{excelProgress || (isExporting ? 'Menyiapkan...' : 'Excel + Foto')}</span>
            </button>

            <button
              type="button"
              onClick={onPrintReport}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Printer className="w-4 h-4 text-slate-700 shrink-0" />
              <span>PDF / Cetak</span>
            </button>

            <button
              type="button"
              onClick={onCopyWhatsApp}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Copy className="w-4 h-4 shrink-0" />
              <span>Salin WhatsApp</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama penerima atau catatan..."
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition min-h-[44px]"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter status penerima"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0"
          >
            {(
              [
                {key: 'all', label: `Semua (${total})`},
                {key: 'sudah', label: `Sudah (${received})`},
                {key: 'belum', label: `Belum (${pending})`},
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filter === tab.key}
                onClick={() => onFilterChange(tab.key)}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap min-h-[36px] tabular-nums ${
                  filter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State & Daftar Interaktif Layar */}
      {filtered.length === 0 ? (
        <div className="px-6 py-14 text-center space-y-3 no-print">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-slate-800 text-base">
            {recipients.length > 0 ? 'Data tidak ditemukan' : 'Belum ada data penerima'}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {recipients.length > 0
              ? 'Tidak ada penerima yang cocok dengan kata kunci pencarian atau filter status saat ini.'
              : 'Tambahkan nama penerima melalui formulir di atas, atau muat 50 daftar nama awal ke perangkat ini.'}
          </p>
          {recipients.length === 0 && (
            <button
              type="button"
              onClick={() => void onLoadStarterNames()}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl transition min-h-[44px]"
            >
              Muat 50 Nama Awal
            </button>
          )}
        </div>
      ) : (
        <div className="no-print">
          {/* Tampilan Tabel Desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 text-center w-14">No</th>
                  <th className="py-3 px-4 text-center w-20">Foto</th>
                  <th className="py-3 px-4">Nama Penerima</th>
                  <th className="py-3 px-4">Catatan / Alamat</th>
                  <th className="py-3 px-4 text-center w-32">Status</th>
                  <th className="py-3 px-4 text-center w-28 no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item, idx) => {
                  const isReceived = item.status === 'sudah';
                  const displayNo = numberById.get(item.id) || idx + 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-center font-mono font-semibold text-slate-500 tabular-nums">
                        {displayNo}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {item.photo ? (
                          <button
                            type="button"
                            onClick={() => onOpenLightbox(item)}
                            className="inline-block rounded-xl overflow-hidden border border-slate-200 hover:ring-2 hover:ring-emerald-600 transition"
                            title="Klik untuk memperbesar foto"
                          >
                            <img
                              src={item.photo}
                              alt={`Foto ${item.name}`}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 object-cover"
                            />
                          </button>
                        ) : (
                          <div
                            className="w-12 h-12 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center mx-auto text-slate-400"
                            title="Tidak ada foto"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 leading-snug">{item.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {formatTimestamp(item.updatedAt || item.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {item.note ? (
                          <p className="text-slate-600 text-sm whitespace-pre-line leading-relaxed">
                            {item.note}
                          </p>
                        ) : (
                          <span className="text-slate-400 italic text-xs">- Tidak ada catatan -</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleStatus(item.id)}
                          title="Ketuk untuk mengubah status"
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap min-h-[36px] ${
                            isReceived
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {isReceived ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          )}
                          <span>{isReceived ? 'Sudah' : 'Belum'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-center no-print">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            title="Edit Data"
                            aria-label={`Edit ${item.name}`}
                            className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition min-h-[40px] min-w-[40px] flex items-center justify-center"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPromptDelete(item)}
                            title="Hapus Data"
                            aria-label={`Hapus ${item.name}`}
                            className="p-2 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition min-h-[40px] min-w-[40px] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tampilan Daftar Ramah Sentuh Mobile */}
          <div className="md:hidden divide-y divide-slate-100">
            {filtered.map((item, idx) => {
              const isReceived = item.status === 'sudah';
              const displayNo = numberById.get(item.id) || idx + 1;
              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {item.photo ? (
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(item)}
                        className="shrink-0 rounded-xl overflow-hidden border border-slate-200"
                      >
                        <img
                          src={item.photo}
                          alt={`Foto ${item.name}`}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 object-cover"
                        />
                      </button>
                    ) : (
                      <div className="shrink-0 w-14 h-14 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span>No. {displayNo}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestamp(item.updatedAt || item.createdAt)}</span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base leading-snug mt-0.5 break-words">
                        {item.name}
                      </h3>
                      {item.note && (
                        <p className="text-xs text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
                          {item.note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 no-print">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(item.id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border transition min-h-[44px] ${
                        isReceived
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {isReceived ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                      <span>{isReceived ? 'Sudah Diterima' : 'Belum Diterima'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        className="p-2.5 text-slate-700 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPromptDelete(item)}
                        aria-label={`Hapus ${item.name}`}
                        className="p-2.5 text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 rounded-lg transition min-h-[44px] min-w-[44px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

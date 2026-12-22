import React, {useRef, useState} from 'react';
import {
  Download,
  FileUp,
  ImageOff,
  ListPlus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {RecipientRecord} from '../types';

interface LightboxModalProps {
  data: {src: string; title: string; caption: string} | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({data, onClose}) => {
  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">{data.title}</h3>
            <p className="text-xs text-slate-500 truncate">{data.caption}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup preview foto"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="bg-slate-900 flex items-center justify-center max-h-[75vh] overflow-hidden p-2">
          <img
            src={data.src}
            alt={data.title}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] w-auto object-contain rounded-lg"
          />
        </div>
      </div>
    </div>
  );
};

interface ManageDataModalProps {
  open: boolean;
  recordCount: number;
  photoCount: number;
  onClose: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => Promise<void>;
  onOpenNameImport: () => void;
  onRestoreStarterNames: () => Promise<void>;
  onClearAllPhotos: () => Promise<void>;
  onResetAll: () => Promise<void>;
}

export const ManageDataModal: React.FC<ManageDataModalProps> = ({
  open,
  recordCount,
  photoCount,
  onClose,
  onExportBackup,
  onImportBackupFile,
  onOpenNameImport,
  onRestoreStarterNames,
  onClearAllPhotos,
  onResetAll,
}) => {
  const [clearPhotosConfirmStep, setClearPhotosConfirmStep] = useState(0);
  const [isClearingPhotos, setIsClearingPhotos] = useState(false);
  const [resetConfirmStep, setResetConfirmStep] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleClose = () => {
    setClearPhotosConfirmStep(0);
    setResetConfirmStep(0);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Kelola & Cadangkan Data</h3>
            <p className="text-xs text-slate-500 tabular-nums">
              {recordCount} data · {photoCount} foto tersimpan lokal di perangkat ini
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal kelola data"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
          {/* Jaminan Privasi Lokal */}
          <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 leading-relaxed">
              <strong className="font-bold block">Privasi Terjaga (100% Lokal)</strong>
              Seluruh daftar nama, catatan, dan foto hanya disimpan di penyimpanan browser lokal
              perangkat Anda (IndexedDB), tidak pernah diunggah atau disimpan di server mana pun.
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {/* 1. Backup */}
            <div className="p-4 space-y-2.5 bg-white">
              <h4 className="font-bold text-sm text-slate-900">1. Unduh Cadangan (.json)</h4>
              <p className="text-xs text-slate-500">
                Simpan seluruh data beserta foto ke file cadangan agar aman atau bisa dipindahkan ke
                perangkat lain.
              </p>
              <button
                type="button"
                onClick={onExportBackup}
                className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 min-h-[44px]"
              >
                <Download className="w-4 h-4" />
                <span>Download File Backup (.json)</span>
              </button>
            </div>

            {/* 2. Restore */}
            <div className="p-4 space-y-2.5 bg-white">
              <h4 className="font-bold text-sm text-slate-900">2. Pulihkan Data (Restore .json)</h4>
              <p className="text-xs text-slate-500">
                Muat ulang data dari file backup (.json) yang pernah diunduh sebelumnya.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void onImportBackupFile(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 px-4 bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 min-h-[44px]"
              >
                <Upload className="w-4 h-4" />
                <span>Pilih File Backup (.json)</span>
              </button>
            </div>

            {/* 3. Impor & Daftar 50 Nama */}
            <div className="p-4 space-y-2.5 bg-white">
              <h4 className="font-bold text-sm text-slate-900">3. Daftar Nama Penerima</h4>
              <p className="text-xs text-slate-500">
                Tempelkan daftar nama baru, atau lengkapi nama yang belum ada dari daftar 50 nama
                awal.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenNameImport();
                  }}
                  className="py-2.5 px-3 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <ListPlus className="w-4 h-4 shrink-0" />
                  <span>Impor Teks Nama</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onRestoreStarterNames()}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold rounded-xl transition flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Lengkapi 50 Nama Awal</span>
                </button>
              </div>
            </div>

            {/* 4. Hapus Semua Foto */}
            <div className="p-4 space-y-2.5 bg-amber-50/50">
              <h4 className="font-bold text-sm text-amber-900">4. Hapus Semua Foto</h4>
              <p className="text-xs text-amber-800 tabular-nums">
                {photoCount > 0
                  ? `Menghapus permanen ${photoCount} foto dokumentasi saja. Nama penerima, catatan, dan status penyaluran tetap aman.`
                  : 'Saat ini belum ada foto dokumentasi yang tersimpan. Nama, catatan, dan status tetap aman.'}
              </p>
              <button
                type="button"
                disabled={photoCount === 0 || isClearingPhotos}
                onClick={async () => {
                  if (photoCount === 0 || isClearingPhotos) return;
                  if (clearPhotosConfirmStep === 0) {
                    setResetConfirmStep(0);
                    setClearPhotosConfirmStep(1);
                    return;
                  }
                  setClearPhotosConfirmStep(0);
                  setIsClearingPhotos(true);
                  try {
                    await onClearAllPhotos();
                  } finally {
                    setIsClearingPhotos(false);
                  }
                }}
                className={`w-full py-2.5 px-4 text-white text-xs sm:text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 min-h-[44px] tabular-nums disabled:bg-slate-200 disabled:text-slate-600 disabled:cursor-not-allowed ${
                  clearPhotosConfirmStep === 1
                    ? 'bg-amber-900 hover:bg-amber-950'
                    : 'bg-amber-700 hover:bg-amber-800'
                }`}
              >
                <ImageOff className="w-4 h-4 shrink-0" />
                <span>
                  {isClearingPhotos
                    ? 'Menghapus foto...'
                    : photoCount === 0
                      ? 'Tidak Ada Foto Tersimpan'
                      : clearPhotosConfirmStep === 1
                        ? `Klik Sekali Lagi untuk Hapus Semua Foto (${photoCount} foto)`
                        : `Hapus Semua Foto (${photoCount} foto)`}
                </span>
              </button>
            </div>

            {/* 5. Reset */}
            <div className="p-4 space-y-2.5 bg-rose-50/40">
              <h4 className="font-bold text-sm text-rose-800">5. Hapus Semua Data</h4>
              <p className="text-xs text-rose-700">
                Menghapus permanen seluruh daftar penerima dan foto dari browser perangkat ini.
              </p>
              <button
                type="button"
                onClick={async () => {
                  if (resetConfirmStep === 0) {
                    setClearPhotosConfirmStep(0);
                    setResetConfirmStep(1);
                    return;
                  }
                  setResetConfirmStep(0);
                  await onResetAll();
                }}
                className={`w-full py-2.5 px-4 text-white text-xs sm:text-sm font-bold rounded-xl transition min-h-[44px] ${
                  resetConfirmStep === 1
                    ? 'bg-red-800 hover:bg-red-900'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {resetConfirmStep === 1
                  ? 'Klik Sekali Lagi untuk Konfirmasi Hapus Permanen'
                  : 'Reset Semua Data'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface NameImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportText: (rawText: string) => Promise<void>;
}

export const NameImportModal: React.FC<NameImportModalProps> = ({
  open,
  onClose,
  onImportText,
}) => {
  const [text, setText] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  if (!open) return null;

  const handleImport = async () => {
    setIsImporting(true);
    try {
      await onImportText(text);
      setText('');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Impor Daftar Nama</h3>
            <p className="text-xs text-slate-500">
              Satu nama per baris. Nomor di depan nama otomatis dihapus.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup impor nama"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <textarea
            rows={9}
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Contoh:\n1. BU LIA\n2. TINI\n3. ASEP BU ENTIN'}
            className="w-full px-3.5 py-3 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition placeholder:text-slate-400 custom-scrollbar"
          />
          <p className="text-xs text-slate-500">
            Nama yang sudah ada di daftar otomatis dilewati.
          </p>
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl transition min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={() => void handleImport()}
              className="flex-1 py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition inline-flex items-center justify-center gap-2 min-h-[44px]"
            >
              <FileUp className="w-4 h-4" />
              <span>{isImporting ? 'Mengimpor...' : 'Impor Nama'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DeleteModalProps {
  target: RecipientRecord | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const DeleteModal: React.FC<DeleteModalProps> = ({target, onClose, onConfirm}) => {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-base">Hapus Data Penerima?</h3>
            <p className="text-xs text-slate-500">Data yang dihapus tidak bisa dikembalikan.</p>
          </div>
        </div>
        <p className="text-sm font-semibold text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200">
          Nama: {target.name}
        </p>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl transition min-h-[44px]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition min-h-[44px]"
          >
            Hapus
          </button>
        </div>
      </div>
    </div>
  );
};

import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {RecipientRecord, RecipientStatus} from '../types';
import {
  findOfficialName,
  findRecipientByName,
  getNameSuggestions,
} from '../utils/nameSearch';
import {compressUploadedPhoto} from '../utils/photo';

interface RecipientFormProps {
  recipients: RecipientRecord[];
  editingRecord: RecipientRecord | null;
  onSave: (payload: {
    id?: string;
    name: string;
    note: string;
    status: RecipientStatus;
    photo: string;
  }) => Promise<void>;
  onCancelEdit: () => void;
  onSelectEdit: (record: RecipientRecord) => void;
  onOpenLightbox: (src: string, title: string, caption?: string) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  focusNameSignal: number;
}

function renderHighlightedName(name: string, query: string): React.ReactNode {
  const q = query.trim();
  const idx = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (idx === -1) return name;

  return (
    <>
      {name.slice(0, idx)}
      <mark className="bg-emerald-100 text-emerald-900 rounded-xs px-0.5">
        {name.slice(idx, idx + q.length)}
      </mark>
      {name.slice(idx + q.length)}
    </>
  );
}

export const RecipientForm: React.FC<RecipientFormProps> = ({
  recipients,
  editingRecord,
  onSave,
  onCancelEdit,
  onSelectEdit,
  onOpenLightbox,
  onToast,
  focusNameSignal,
}) => {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<RecipientStatus>('belum');
  const [photo, setPhoto] = useState('');
  const [photoInfo, setPhotoInfo] = useState('');
  const [isPhotoProcessing, setIsPhotoProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const blurTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (editingRecord) {
      setName(editingRecord.name);
      setNote(editingRecord.note || '');
      setStatus(editingRecord.status);
      setPhoto(editingRecord.photo || '');
      setPhotoInfo(editingRecord.photo ? 'Foto dokumentasi tersimpan' : '');
      setShowSuggestions(false);
    } else {
      setName('');
      setNote('');
      setStatus('belum');
      setPhoto('');
      setPhotoInfo('');
      setShowSuggestions(false);
    }
  }, [editingRecord]);

  useEffect(() => {
    if (focusNameSignal > 0) {
      nameInputRef.current?.focus();
    }
  }, [focusNameSignal]);

  const suggestions = showSuggestions ? getNameSuggestions(name, recipients) : [];
  const duplicate = findRecipientByName(name, recipients, editingRecord?.id);
  const duplicateNumber = duplicate
    ? recipients.findIndex((item) => item.id === duplicate.id) + 1
    : 0;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    const resetInput = () => {
      try {
        input.value = '';
      } catch {
        // Abaikan
      }
    };

    if (isPhotoProcessing) {
      onToast('Tunggu, foto sebelumnya sedang diproses.', 'info');
      resetInput();
      return;
    }

    setIsPhotoProcessing(true);
    setProcessingLabel('Memproses foto...');

    try {
      const result = await compressUploadedPhoto(file, () => {
        setProcessingLabel('Mengonversi HEIC...');
        onToast('Mengonversi foto HEIC ke JPEG. Mohon tunggu 2–5 detik...', 'info');
      });
      setPhoto(result.dataUrl);
      setPhotoInfo(`Terkompresi (${result.width}x${result.height}px • ~${result.kb} KB)`);
      onToast('Foto siap disimpan.', 'success');
    } catch (err) {
      const errorObj = err as Error & {code?: string};
      if (errorObj.message === 'INVALID_FILE_TYPE') {
        onToast('File harus berupa foto: JPG, PNG, WebP, HEIC, GIF, BMP, atau AVIF.', 'error');
      } else if (errorObj.code === 'HEIC_UNSUPPORTED' || errorObj.code === 'HEIC_TIMEOUT') {
        onToast(
          'Foto HEIC gagal dikonversi. Coba ekspor sebagai JPEG atau ambil ulang lewat kamera.',
          'error'
        );
      } else {
        onToast('Foto gagal diproses. Coba pilih foto JPG/PNG atau ambil ulang lewat kamera.', 'error');
      }
    } finally {
      setIsPhotoProcessing(false);
      setProcessingLabel('');
      resetInput();
    }
  };

  const clearPhoto = () => {
    setPhoto('');
    setPhotoInfo('');
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const selectSuggestion = (selectedName: string) => {
    setName(selectedName);
    setShowSuggestions(false);
    setActiveSuggestionIdx(-1);
    nameInputRef.current?.focus();
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = suggestions[activeSuggestionIdx >= 0 ? activeSuggestionIdx : 0];
      if (target) selectSuggestion(target.name);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setActiveSuggestionIdx(-1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isPhotoProcessing) {
      onToast('Tunggu, foto sedang diproses. Setelah selesai, tekan Simpan lagi.', 'info');
      return;
    }

    setShowSuggestions(false);

    let cleanedName = name.replace(/\s+/g, ' ').trim();
    const officialName = findOfficialName(cleanedName, recipients);
    if (officialName) {
      cleanedName = officialName;
      setName(officialName);
    }

    if (!cleanedName) {
      onToast('Nama penerima wajib diisi!', 'error');
      nameInputRef.current?.focus();
      return;
    }

    const dup = findRecipientByName(cleanedName, recipients, editingRecord?.id);
    if (dup) {
      const dupNo = recipients.findIndex((r) => r.id === dup.id) + 1;
      onToast(
        `Nama "${cleanedName}" sudah terdaftar (No. ${dupNo}). Gunakan tombol edit pada tabel untuk mengubah datanya.`,
        'error'
      );
      nameInputRef.current?.focus();
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        id: editingRecord?.id,
        name: cleanedName,
        note: note.trim(),
        status,
        photo,
      });
      if (!editingRecord) {
        setName('');
        setNote('');
        setStatus('belum');
        clearPhoto();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      id="input-data"
      className="bg-white rounded-2xl border border-slate-200 no-print"
    >
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900 text-base sm:text-lg">
            {editingRecord ? 'Edit Data Penerima' : 'Input Penerima Baru'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {editingRecord
              ? 'Perbarui catatan, status penyaluran, atau foto dokumentasi.'
              : 'Ketik nama untuk saran otomatis dari daftar terdaftar, lalu lampirkan foto jika ada.'}
          </p>
        </div>
        {editingRecord && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <X className="w-3.5 h-3.5" />
            <span>Batal Edit</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Input Nama */}
          <div className="relative">
            <label htmlFor="input-name" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Penerima <span className="text-rose-600">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="input-name"
              type="text"
              required
              autoComplete="off"
              spellCheck={false}
              value={name}
              placeholder="Ketik nama, akan muncul saran dari daftar..."
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showSuggestions && suggestions.length > 0}
              aria-controls="name-suggestions"
              onChange={(e) => {
                setName(e.target.value);
                setShowSuggestions(true);
                setActiveSuggestionIdx(-1);
              }}
              onFocus={() => {
                if (blurTimeoutRef.current) window.clearTimeout(blurTimeoutRef.current);
                if (name.trim()) setShowSuggestions(true);
              }}
              onBlur={() => {
                blurTimeoutRef.current = window.setTimeout(() => {
                  const official = findOfficialName(name, recipients);
                  if (official) {
                    setName(official);
                  } else {
                    setName((prev) => prev.replace(/\s+/g, ' ').trim());
                  }
                  setShowSuggestions(false);
                }, 180);
              }}
              onKeyDown={handleNameKeyDown}
              className="w-full px-3.5 py-3 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition placeholder:text-slate-400 min-h-[44px]"
            />

            {showSuggestions && suggestions.length > 0 && (
              <div
                id="name-suggestions"
                className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-60 overflow-y-auto custom-scrollbar"
              >
                <div className="px-3.5 py-2 text-[11px] font-semibold text-slate-500 bg-slate-50 border-b border-slate-100 sticky top-0">
                  Saran nama sesuai daftar
                </div>
                {suggestions.map((item, idx) => (
                  <button
                    key={item.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectSuggestion(item.name);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-sm font-semibold flex items-center justify-between gap-3 border-b border-slate-100 last:border-b-0 transition-colors min-h-[44px] ${
                      idx === activeSuggestionIdx
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="truncate">{renderHighlightedName(item.name, name)}</span>
                    <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                      No. {item.number}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {duplicate && (
              <p className="mt-1.5 text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Nama sudah terdaftar pada No. {duplicateNumber}.{' '}
                  <button
                    type="button"
                    onClick={() => onSelectEdit(duplicate)}
                    className="underline decoration-amber-500 hover:text-amber-900 font-bold"
                  >
                    Buka data ini
                  </button>
                </span>
              </p>
            )}
          </div>

          {/* Status Penyaluran */}
          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">
              Status Penyaluran
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('sudah')}
                className={`py-2.5 px-3 rounded-xl border text-sm font-semibold transition flex items-center justify-center gap-2 min-h-[46px] whitespace-nowrap ${
                  status === 'sudah'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Sudah Diterima</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('belum')}
                className={`py-2.5 px-3 rounded-xl border text-sm font-semibold transition flex items-center justify-center gap-2 min-h-[46px] whitespace-nowrap ${
                  status === 'belum'
                    ? 'bg-amber-700 text-white border-amber-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span>Belum / Daftar</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Catatan */}
          <div>
            <label htmlFor="input-note" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Catatan / Alamat / Keterangan
            </label>
            <textarea
              id="input-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: RT 03/05 No. 12, Lansia, 1 Paket Beras + Minyak..."
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition placeholder:text-slate-400 resize-none"
            />
          </div>

          {/* Input Foto */}
          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">
              Foto Dokumentasi{' '}
              <span className="text-xs font-normal text-slate-500">(Otomatis dikompres)</span>
            </span>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handlePhotoChange(e)}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handlePhotoChange(e)}
            />

            {!photo ? (
              <div className="grid grid-cols-2 gap-2.5 h-[92px]">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 active:scale-[0.98] text-emerald-800 rounded-xl p-2 transition min-h-[44px]"
                >
                  <Camera className="w-5 h-5 text-emerald-700" />
                  <span className="text-xs font-bold">Ambil Kamera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-slate-700 rounded-xl p-2 transition min-h-[44px]"
                >
                  <ImageIcon className="w-5 h-5 text-slate-600" />
                  <span className="text-xs font-bold">Pilih Galeri</span>
                </button>
              </div>
            ) : (
              <div className="h-[92px] rounded-xl border border-slate-200 bg-slate-50 flex items-center px-3 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox(photo, name || 'Preview Foto', 'Dokumentasi Foto')
                  }
                  className="shrink-0 rounded-lg overflow-hidden border border-slate-300 hover:ring-2 hover:ring-emerald-600 transition"
                >
                  <img
                    src={photo}
                    alt="Preview foto dokumentasi"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-cover"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Foto Siap Disimpan</span>
                  </p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5 tabular-nums">
                    {photoInfo || 'Terkompresi otomatis'}
                  </p>
                  <div className="flex gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 px-2.5 py-1 rounded-md hover:bg-slate-50 transition"
                    >
                      Ganti Foto
                    </button>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-md hover:bg-rose-100 transition"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={isPhotoProcessing || isSaving}
          className="w-full py-3.5 px-5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] text-white font-bold text-sm sm:text-base rounded-xl transition flex items-center justify-center gap-2 min-h-[48px]"
        >
          {editingRecord ? <Save className="w-4 h-4" /> : <Plus className="w-5 h-5" />}
          <span>
            {isPhotoProcessing
              ? processingLabel || 'Memproses foto...'
              : isSaving
                ? 'Menyimpan...'
                : editingRecord
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Penerima'}
          </span>
        </button>
      </form>
    </section>
  );
};

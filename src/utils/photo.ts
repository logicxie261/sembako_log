import {heicTo} from 'heic-to';

const PHOTO_MAX_SIDE = 800;
const PHOTO_JPEG_QUALITY = 0.72;

export interface ProcessedPhoto {
  dataUrl: string;
  width: number;
  height: number;
  kb: number;
}

export async function isHeicFile(file: File): Promise<boolean> {
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  if (type.includes('heic') || type.includes('heif') || /\.(heic|heif)$/.test(name)) {
    return true;
  }
  try {
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (head.length < 12) return false;
    const brand = String.fromCharCode(head[4], head[5], head[6], head[7]);
    return /^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1)$/i.test(brand);
  } catch {
    return false;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, code: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('Waktu pemrosesan habis') as Error & {code?: string};
      err.code = code;
      reject(err);
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function convertHeicToJpeg(file: File): Promise<Blob> {
  let result: Blob | Blob[];
  try {
    result = await withTimeout(
      heicTo({blob: file, type: 'image/jpeg', quality: 0.9}),
      60000,
      'HEIC_TIMEOUT'
    );
  } catch (err) {
    const existing = err as Error & {code?: string};
    if (existing?.code === 'HEIC_TIMEOUT') throw existing;
    const wrapped = new Error('Konversi HEIC gagal') as Error & {code?: string};
    wrapped.code = 'HEIC_UNSUPPORTED';
    throw wrapped;
  }

  const blob = Array.isArray(result) ? result[0] : result;
  if (!(blob instanceof Blob) || blob.size === 0) {
    const wrapped = new Error('Hasil konversi HEIC kosong') as Error & {code?: string};
    wrapped.code = 'HEIC_UNSUPPORTED';
    throw wrapped;
  }
  return blob;
}

async function processPhotoBlob(blob: Blob): Promise<ProcessedPhoto> {
  let source: ImageBitmap | HTMLImageElement | null = null;
  let objectUrl = '';

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        source = await createImageBitmap(blob, {imageOrientation: 'from-image'});
      } catch {
        source = null;
      }
    }

    if (!source) {
      objectUrl = URL.createObjectURL(blob);
      source = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gambar tidak dapat dibaca'));
        img.decoding = 'async';
        img.src = objectUrl;
      });
    }

    const naturalWidth =
      source instanceof ImageBitmap ? source.width : source.naturalWidth || source.width;
    const naturalHeight =
      source instanceof ImageBitmap ? source.height : source.naturalHeight || source.height;
    if (!naturalWidth || !naturalHeight) {
      throw new Error('Ukuran foto tidak valid');
    }

    let width = naturalWidth;
    let height = naturalHeight;
    if (width > height && width > PHOTO_MAX_SIDE) {
      height = Math.round((height * PHOTO_MAX_SIDE) / width);
      width = PHOTO_MAX_SIDE;
    } else if (height >= width && height > PHOTO_MAX_SIDE) {
      width = Math.round((width * PHOTO_MAX_SIDE) / height);
      height = PHOTO_MAX_SIDE;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY);
    canvas.width = 0;
    canvas.height = 0;
    if (!dataUrl || dataUrl.length < 100) throw new Error('Kompresi foto gagal');

    return {
      dataUrl,
      width,
      height,
      kb: Math.round((dataUrl.length * 3) / 4 / 1024),
    };
  } finally {
    if (source && 'close' in source && typeof source.close === 'function') {
      try {
        source.close();
      } catch {
        // Abaikan
      }
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function compressUploadedPhoto(
  file: File,
  onHeicStart?: () => void
): Promise<ProcessedPhoto> {
  let heic = false;
  try {
    heic = await isHeicFile(file);
  } catch {
    heic = /\.(heic|heif)$/i.test(file.name || '');
  }

  const isImage = file.type ? file.type.startsWith('image/') : heic;
  if (!isImage && !heic) {
    throw new Error('INVALID_FILE_TYPE');
  }

  let sourceBlob: Blob = file;
  if (heic) {
    onHeicStart?.();
    sourceBlob = await convertHeicToJpeg(file);
  }

  return processPhotoBlob(sourceBlob);
}

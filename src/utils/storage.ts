import {buildSeedRecords} from '../data/seedRecipients';
import type {RecipientRecord, StorageMode} from '../types';

const DB_NAME = 'SembakoFieldDB';
const DB_VERSION = 1;
const STORE_NAME = 'recipients';
const SEED_FLAG_KEY = 'sembakoSeed50Loaded_v1';
const FALLBACK_KEY = 'sembakoRecordsFallback_v1';
const LAST_BACKUP_KEY = 'sembakoLastBackupAt';
export const MAX_IMPORT_RECORDS = 5000;
const MAX_PHOTO_DATA_LENGTH = 12 * 1024 * 1024;

let db: IDBDatabase | null = null;
let storageMode: StorageMode = 'indexeddb';
let memoryFallbackRecords: RecipientRecord[] = [];
let persistentStorageRequested = false;

export function generateRecordId(): string {
  return `rec_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export function getStorageMode(): StorageMode {
  return storageMode;
}

export function sanitizeRecord(input: unknown): RecipientRecord | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  const name =
    typeof raw.name === 'string'
      ? raw.name.replace(/\s+/g, ' ').trim().slice(0, 120)
      : '';
  if (!name) return null;

  let id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    id = generateRecordId();
  }

  const note = typeof raw.note === 'string' ? raw.note.slice(0, 1000) : '';
  const status = raw.status === 'sudah' ? 'sudah' : 'belum';

  let photo = typeof raw.photo === 'string' ? raw.photo.trim() : '';
  const safePhotoPrefix = /^data:image\/(jpeg|jpg|png|webp|gif|bmp|avif);base64,/i;
  if (!photo || !safePhotoPrefix.test(photo) || photo.length > MAX_PHOTO_DATA_LENGTH) {
    photo = '';
  }

  const createdRaw = Number(raw.createdAt);
  const updatedRaw = Number(raw.updatedAt);
  const createdAt = Number.isFinite(createdRaw) && createdRaw > 0 ? createdRaw : Date.now();
  const updatedAt = Number.isFinite(updatedRaw) && updatedRaw > 0 ? updatedRaw : createdAt;

  return {
    id,
    name,
    note,
    status,
    photo,
    createdAt,
    updatedAt,
    seeded: raw.seeded === true,
  };
}

export function sortRecipients(records: RecipientRecord[]): RecipientRecord[] {
  return records.slice().sort((a, b) => {
    const diff = (a.createdAt || 0) - (b.createdAt || 0);
    return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
  });
}

export function cleanAndDedupeRecipients(records: unknown[]): RecipientRecord[] {
  const seenIds = new Set<string>();
  const cleaned: RecipientRecord[] = [];
  for (const raw of records) {
    const record = sanitizeRecord(raw);
    if (!record) continue;
    if (seenIds.has(record.id)) {
      record.id = generateRecordId();
    }
    seenIds.add(record.id);
    cleaned.push(record);
  }
  return sortRecipients(cleaned);
}

function readFallbackRecords(): RecipientRecord[] {
  if (storageMode === 'memory') return memoryFallbackRecords.slice();
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? cleanAndDedupeRecipients(parsed) : [];
  } catch {
    return memoryFallbackRecords.slice();
  }
}

function writeFallbackRecords(records: RecipientRecord[]): void {
  if (storageMode === 'memory') {
    memoryFallbackRecords = records;
    return;
  }
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(records));
  } catch {
    storageMode = 'memory';
    memoryFallbackRecords = records;
  }
}

export function initLocalDatabase(): Promise<StorageMode> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      storageMode = 'localstorage';
      resolve(storageMode);
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      storageMode = 'localstorage';
      resolve(storageMode);
      return;
    }

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('createdAt', 'createdAt', {unique: false});
      }
    };

    request.onsuccess = (event) => {
      db = (event.target as IDBOpenDBRequest).result;
      storageMode = 'indexeddb';
      resolve(storageMode);
    };

    request.onerror = () => {
      storageMode = 'localstorage';
      resolve(storageMode);
    };
  });
}

export function loadAllRecipients(): Promise<RecipientRecord[]> {
  if (storageMode !== 'indexeddb' || !db) {
    return Promise.resolve(readFallbackRecords());
  }

  return new Promise((resolve, reject) => {
    if (!db) {
      resolve([]);
      return;
    }
    const tx = db.transaction([STORE_NAME], 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();

    req.onsuccess = () => {
      const results = Array.isArray(req.result) ? req.result : [];
      resolve(cleanAndDedupeRecipients(results));
    };
    req.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

export function saveRecordToDB(record: RecipientRecord): Promise<void> {
  if (storageMode !== 'indexeddb' || !db) {
    const records = readFallbackRecords();
    const idx = records.findIndex((r) => r.id === record.id);
    if (idx >= 0) records[idx] = record;
    else records.push(record);
    writeFallbackRecords(records);
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database lokal belum siap'));
      return;
    }
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

export function deleteRecordFromDB(id: string): Promise<void> {
  if (storageMode !== 'indexeddb' || !db) {
    writeFallbackRecords(readFallbackRecords().filter((r) => r.id !== id));
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database lokal belum siap'));
      return;
    }
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

export function clearAllRecordsFromDB(): Promise<void> {
  if (storageMode !== 'indexeddb' || !db) {
    writeFallbackRecords([]);
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database lokal belum siap'));
      return;
    }
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

export function clearAllPhotosFromDB(): Promise<number> {
  const now = Date.now();

  if (storageMode !== 'indexeddb' || !db) {
    const records = readFallbackRecords();
    let clearedCount = 0;
    const updated = records.map((record) => {
      if (!record.photo) return record;
      clearedCount++;
      return {...record, photo: '', updatedAt: now};
    });
    if (clearedCount > 0) {
      writeFallbackRecords(updated);
    }
    return Promise.resolve(clearedCount);
  }

  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new Error('Database lokal belum siap'));
      return;
    }

    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    let clearedCount = 0;

    tx.oncomplete = () => resolve(clearedCount);
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus foto dari penyimpanan lokal'));
    tx.onabort = () => reject(tx.error || new Error('Penghapusan foto dibatalkan'));

    const req = store.getAll();
    req.onsuccess = () => {
      const results = Array.isArray(req.result) ? req.result : [];
      for (const raw of results) {
        const record = raw as RecipientRecord;
        if (!record || typeof record !== 'object' || !record.photo) continue;
        store.put({...record, photo: '', updatedAt: now});
        clearedCount++;
      }
    };
    req.onerror = (event) => reject((event.target as IDBRequest).error);
  });
}

function hasSeedFlag(): boolean {
  try {
    return localStorage.getItem(SEED_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSeedLoaded(): void {
  try {
    localStorage.setItem(SEED_FLAG_KEY, '1');
  } catch {
    // Abaikan jika browser membatasi localStorage
  }
}

export async function seedInitialRecipientsIfNeeded(
  existingRecords: RecipientRecord[]
): Promise<number> {
  if (existingRecords.length > 0) {
    markSeedLoaded();
    return 0;
  }
  if (hasSeedFlag()) return 0;

  const records = buildSeedRecords();
  for (const record of records) {
    await saveRecordToDB(record);
  }
  markSeedLoaded();
  return records.length;
}

export async function restoreStarterNamesMissing(
  existingRecords: RecipientRecord[]
): Promise<number> {
  const existingNames = new Set(
    existingRecords.map((r) => r.name.trim().replace(/\s+/g, ' ').toUpperCase())
  );
  const starter = buildSeedRecords();
  let addedCount = 0;

  for (const record of starter) {
    const key = record.name.trim().replace(/\s+/g, ' ').toUpperCase();
    if (existingNames.has(key)) continue;
    await saveRecordToDB(record);
    existingNames.add(key);
    addedCount++;
  }
  markSeedLoaded();
  return addedCount;
}

export async function ensurePersistentStorage(): Promise<void> {
  if (persistentStorageRequested) return;
  persistentStorageRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const persisted = await navigator.storage.persisted();
      if (!persisted) {
        await navigator.storage.persist();
      }
    }
  } catch {
    // Abaikan jika browser tidak mendukung storage.persist
  }
}

export function markBackupTimestamp(): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  } catch {
    // Abaikan
  }
}

export function shouldRemindBackup(recordCount: number): boolean {
  if (recordCount === 0) return false;
  try {
    const last = Number(localStorage.getItem(LAST_BACKUP_KEY) || 0);
    const fourteenDays = 14 * 24 * 60 * 60 * 1000;
    return Date.now() - last >= fourteenDays;
  } catch {
    return false;
  }
}

export type RecipientStatus = 'sudah' | 'belum';

export type FilterMode = 'all' | 'sudah' | 'belum';

export interface RecipientRecord {
  id: string;
  name: string;
  note: string;
  status: RecipientStatus;
  photo: string;
  createdAt: number;
  updatedAt: number;
  seeded?: boolean;
}

export interface BackupPayload {
  app: string;
  exportedAt: string;
  count: number;
  data: RecipientRecord[];
}

export type StorageMode = 'indexeddb' | 'localstorage' | 'memory';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface BucketSummary {
  id: string;
  name: string;
  public: boolean;
  createdAt: string;
  fileCount: number;
  totalBytes: number;
}

export interface StorageEntry {
  kind: 'folder' | 'file';
  name: string;
  /** Full object path inside the bucket, e.g. "Data_Mahasiswa/transkrip.pdf" or "Data_Mahasiswa" */
  fullPath: string;
  /** Parent folder path inside the bucket, e.g. "" for root or "Data_Mahasiswa" */
  parentPath: string;
  sizeBytes: number;
  updatedAt: string | null;
  mimeType: string | null;
  publicUrl?: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg', '.png'] as const;
export const ALLOWED_ACCEPT_ATTR = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png';
export const EMPTY_FOLDER_PLACEHOLDER = '.emptyFolderPlaceholder';

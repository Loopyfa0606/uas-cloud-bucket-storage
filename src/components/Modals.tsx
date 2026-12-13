import React, { useEffect, useState } from 'react';
import { AlertTriangle, FolderPen, FolderPlus, HardDrive, Loader2, X } from 'lucide-react';
import { sanitizeBucketName, sanitizeFolderName } from '@/src/services/storageService';
import { BucketSummary } from '@/src/types/storage';

interface CreateBucketModalProps {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (bucketName: string) => Promise<void>;
}

export function CreateBucketModal({
  open,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setErrorMsg('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = sanitizeBucketName(e.target.value);
    setName(sanitized);
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeBucketName(name).replace(/^-+|-+$/g, '');
    if (cleaned.length < 3) {
      setErrorMsg('Nama bucket minimal 3 karakter (huruf kecil a-z, angka 0-9, atau tanda hubung -).');
      return;
    }
    await onSubmit(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-create-bucket-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#0D7A5F] border border-[#0D7A5F]/20">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="modal-create-bucket-title"
                className="text-base font-semibold text-slate-900"
              >
                Buat bucket baru
              </h2>
              <p className="text-xs text-slate-500">
                Bucket baru dibuat dengan akses publik (`public: true`).
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="bucket-name-input"
              className="block text-sm font-medium text-slate-700"
            >
              Nama bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={handleChange}
              disabled={isSubmitting}
              placeholder="contoh: bucket-akademik"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/15 disabled:bg-slate-50"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Mendukung huruf kecil (a-z), angka (0-9), dan tanda hubung (-). Contoh:{' '}
              <span className="font-mono text-slate-700">bucket-akademik</span>.
            </p>
            {errorMsg && <p className="mt-1.5 text-xs font-medium text-red-600">{errorMsg}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || name.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A634D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Membuat...' : 'Buat bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  open: boolean;
  bucketName: string;
  currentPath: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  open,
  bucketName,
  currentPath,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [folderName, setFolderName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setFolderName('');
      setErrorMsg('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const targetLocation = currentPath ? `${bucketName}/${currentPath}/` : `${bucketName}/`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeFolderName(folderName);
    if (!cleaned) {
      setErrorMsg('Masukkan nama folder yang valid (tanpa karakter garis miring).');
      return;
    }
    await onSubmit(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-create-folder-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="modal-create-folder-title"
                className="text-base font-semibold text-slate-900"
              >
                Folder baru
              </h2>
              <p className="truncate font-mono text-xs text-slate-500">Lokasi: {targetLocation}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="folder-name-input"
              className="block text-sm font-medium text-slate-700"
            >
              Nama folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              disabled={isSubmitting}
              placeholder="contoh: Data_Mahasiswa"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/15 disabled:bg-slate-50"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Folder dibuat dengan mengunggah penanda{' '}
              <span className="font-mono text-slate-700">.emptyFolderPlaceholder</span> ke Supabase
              Storage.
            </p>
            {errorMsg && <p className="mt-1.5 text-xs font-medium text-red-600">{errorMsg}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || folderName.trim().length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A634D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Membuat...' : 'Buat folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  isSubmitting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-confirm-delete-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-200/70">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="modal-confirm-delete-title"
              className="text-base font-semibold text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface RenameFolderModalProps {
  open: boolean;
  currentName: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (newName: string) => Promise<void>;
}

export function RenameFolderModal({
  open,
  currentName,
  isSubmitting,
  onClose,
  onSubmit,
}: RenameFolderModalProps) {
  const [newName, setNewName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setNewName(currentName);
      setErrorMsg('');
    }
  }, [open, currentName]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeFolderName(newName);
    if (!cleaned) {
      setErrorMsg('Masukkan nama folder yang valid (tanpa karakter garis miring).');
      return;
    }
    if (cleaned === currentName) {
      onClose();
      return;
    }
    await onSubmit(cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-rename-folder-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#0D7A5F] border border-[#0D7A5F]/20">
              <FolderPen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="modal-rename-folder-title"
                className="text-base font-semibold text-slate-900"
              >
                Ubah nama folder
              </h2>
              <p className="truncate text-xs text-slate-500">
                Memindahkan seluruh isi folder ke nama baru.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="rename-folder-input"
              className="block text-sm font-medium text-slate-700"
            >
              Nama folder baru
            </label>
            <input
              id="rename-folder-input"
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              disabled={isSubmitting}
              placeholder="Masukkan nama folder baru"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/15 disabled:bg-slate-50"
            />
            {errorMsg && <p className="mt-1.5 text-xs font-medium text-red-600">{errorMsg}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || newName.trim().length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A634D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Menyimpan...' : 'Simpan nama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteBucketModalProps {
  open: boolean;
  buckets: BucketSummary[];
  defaultBucketId: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (bucketId: string) => Promise<void>;
}

export function DeleteBucketModal({
  open,
  buckets,
  defaultBucketId,
  isSubmitting,
  onClose,
  onConfirm,
}: DeleteBucketModalProps) {
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (open) {
      if (defaultBucketId && buckets.some((b) => b.id === defaultBucketId)) {
        setSelectedId(defaultBucketId);
      } else if (buckets.length > 0) {
        setSelectedId(buckets[0].id);
      } else {
        setSelectedId('');
      }
    }
  }, [open, defaultBucketId, buckets]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const targetBucket = buckets.find((b) => b.id === selectedId) ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-delete-bucket-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-200/70">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="modal-delete-bucket-title"
                className="text-base font-semibold text-slate-900"
              >
                Hapus bucket
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Pilih bucket yang ingin dikosongkan seluruh isinya lalu dihapus permanen.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div>
            <label
              htmlFor="delete-bucket-select"
              className="block text-sm font-medium text-slate-700"
            >
              Pilih bucket yang akan dihapus
            </label>
            <select
              id="delete-bucket-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              disabled={isSubmitting || buckets.length === 0}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/15 disabled:bg-slate-50"
            >
              {buckets.map((bucket) => (
                <option key={bucket.id} value={bucket.id}>
                  {bucket.name} ({bucket.fileCount} file)
                </option>
              ))}
            </select>
          </div>

          {targetBucket && (
            <p className="text-xs leading-relaxed text-slate-600">
              Seluruh isi di dalam bucket{' '}
              <span className="font-mono font-semibold text-slate-900">{targetBucket.name}</span> (
              {targetBucket.fileCount} file) akan dihapus terlebih dahulu sebelum bucket dihapus
              permanen.
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSubmitting || !selectedId}
            onClick={() => selectedId && onConfirm(selectedId)}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Menghapus...' : 'Kosongkan & Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}

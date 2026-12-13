import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Menu, X } from 'lucide-react';
import { FileTypeIcon, getFileTypeLabel } from '@/src/components/FileTypeIcon';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  DeleteBucketModal,
  RenameFolderModal,
} from '@/src/components/Modals';
import { Sidebar } from '@/src/components/Sidebar';
import { ToastContainer } from '@/src/components/ToastContainer';
import {
  createBucket,
  createFolder,
  deleteBucketWithContents,
  deleteFile,
  deleteFolderWithContents,
  downloadFileFromBucket,
  fetchBucketsWithStats,
  formatBytes,
  formatUploadDate,
  listAllEntriesInBucket,
  listFolderEntries,
  renameFolder,
  uploadFiles,
} from '@/src/services/storageService';
import {
  ALLOWED_ACCEPT_ATTR,
  BucketSummary,
  StorageEntry,
  ToastMessage,
  ToastType,
} from '@/src/types/storage';

export default function App() {
  const [buckets, setBuckets] = useState<BucketSummary[]>([]);
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [entries, setEntries] = useState<StorageEntry[]>([]);
  const [allBucketEntries, setAllBucketEntries] = useState<StorageEntry[] | null>(null);

  const [isLoadingBuckets, setIsLoadingBuckets] = useState<boolean>(true);
  const [isLoadingEntries, setIsLoadingEntries] = useState<boolean>(false);
  const [isLoadingSearchIndex, setIsLoadingSearchIndex] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [downloadingPath, setDownloadingPath] = useState<string | null>(null);

  // Modal states
  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState<boolean>(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState<boolean>(false);
  const [isDeleteBucketOpen, setIsDeleteBucketOpen] = useState<boolean>(false);
  const [isSubmittingModal, setIsSubmittingModal] = useState<boolean>(false);
  const [deleteFileTarget, setDeleteFileTarget] = useState<StorageEntry | null>(null);
  const [renameFolderTarget, setRenameFolderTarget] = useState<StorageEntry | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<StorageEntry | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef<number>(0);

  const addToast = useCallback((type: ToastType, title: string, description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, description }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadBuckets = useCallback(
    async (preferredBucketId?: string | null) => {
      setIsLoadingBuckets(true);
      try {
        const list = await fetchBucketsWithStats();
        setBuckets(list);

        setSelectedBucketId((prevSelected) => {
          if (preferredBucketId && list.some((b) => b.id === preferredBucketId)) {
            return preferredBucketId;
          }
          if (prevSelected && list.some((b) => b.id === prevSelected)) {
            return prevSelected;
          }
          return list.length > 0 ? list[0].id : null;
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal memuat daftar bucket.';
        addToast('error', 'Gagal terhubung ke Supabase Storage', message);
      } finally {
        setIsLoadingBuckets(false);
      }
    },
    [addToast]
  );

  const loadEntries = useCallback(
    async (bucketId: string, path: string) => {
      setIsLoadingEntries(true);
      try {
        const items = await listFolderEntries(bucketId, path);
        setEntries(items);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gagal memuat isi folder.';
        addToast('error', 'Gagal memuat isi bucket', message);
        setEntries([]);
      } finally {
        setIsLoadingEntries(false);
      }
    },
    [addToast]
  );

  // Initial bucket load
  useEffect(() => {
    loadBuckets();
  }, [loadBuckets]);

  // Load folder contents when bucket or path changes
  useEffect(() => {
    if (!selectedBucketId) {
      setEntries([]);
      return;
    }
    loadEntries(selectedBucketId, currentPath);
  }, [selectedBucketId, currentPath, loadEntries]);

  // Reset search index when switching buckets
  useEffect(() => {
    setAllBucketEntries(null);
    setSearchQuery('');
  }, [selectedBucketId]);

  // Lazily build full-bucket search index when user types in search box
  useEffect(() => {
    if (!selectedBucketId || searchQuery.trim() === '' || allBucketEntries !== null) {
      return;
    }

    let cancelled = false;
    setIsLoadingSearchIndex(true);

    listAllEntriesInBucket(selectedBucketId)
      .then((allItems) => {
        if (!cancelled) {
          setAllBucketEntries(allItems);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Gagal menelusuri bucket.';
          addToast('error', 'Pencarian gagal', message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSearchIndex(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBucketId, searchQuery, allBucketEntries, addToast]);

  const refreshActiveWorkspace = useCallback(async () => {
    if (!selectedBucketId) return;
    setAllBucketEntries(null);
    await Promise.all([loadEntries(selectedBucketId, currentPath), loadBuckets(selectedBucketId)]);
  }, [selectedBucketId, currentPath, loadEntries, loadBuckets]);

  const handleSelectBucket = (bucketId: string) => {
    if (bucketId === selectedBucketId) {
      setCurrentPath('');
      return;
    }
    setSelectedBucketId(bucketId);
    setCurrentPath('');
  };

  const handleCreateBucket = async (bucketName: string) => {
    setIsSubmittingModal(true);
    try {
      await createBucket(bucketName);
      setIsCreateBucketOpen(false);
      setCurrentPath('');
      await loadBuckets(bucketName);
      addToast('success', 'Bucket berhasil dibuat', `Bucket "${bucketName}" siap digunakan.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat bucket.';
      addToast('error', 'Gagal membuat bucket', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!selectedBucketId) return;
    setIsSubmittingModal(true);
    try {
      await createFolder(selectedBucketId, currentPath, folderName);
      setIsCreateFolderOpen(false);
      await refreshActiveWorkspace();
      addToast('success', 'Folder berhasil dibuat', `Folder "${folderName}" telah ditambahkan.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat folder.';
      addToast('error', 'Gagal membuat folder', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleProcessUpload = async (fileList: FileList | File[]) => {
    if (!selectedBucketId) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const result = await uploadFiles(selectedBucketId, currentPath, files);

      if (result.uploaded.length > 0) {
        addToast(
          'success',
          `${result.uploaded.length} file berhasil diunggah`,
          result.uploaded.join(', ')
        );
      }

      if (result.rejected.length > 0) {
        addToast(
          'error',
          'Format file tidak didukung',
          `Hanya mendukung .pdf, .docx, .xlsx, .jpg, .png. Ditolak: ${result.rejected.join(', ')}`
        );
      }

      if (result.errors.length > 0) {
        for (const errItem of result.errors) {
          addToast('error', `Gagal mengunggah ${errItem.name}`, errItem.message);
        }
      }

      if (result.uploaded.length > 0) {
        await refreshActiveWorkspace();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengunggah file.';
      addToast('error', 'Gagal mengunggah file', message);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmDeleteFile = async () => {
    if (!selectedBucketId || !deleteFileTarget) return;
    setIsSubmittingModal(true);
    try {
      await deleteFile(selectedBucketId, deleteFileTarget.fullPath);
      const deletedName = deleteFileTarget.name;
      setDeleteFileTarget(null);
      await refreshActiveWorkspace();
      addToast('success', 'File berhasil dihapus', `"${deletedName}" telah dihapus dari storage.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus file.';
      addToast('error', 'Gagal menghapus file', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleConfirmRenameFolder = async (newName: string) => {
    if (!selectedBucketId || !renameFolderTarget) return;
    setIsSubmittingModal(true);
    try {
      const oldName = renameFolderTarget.name;
      await renameFolder(selectedBucketId, renameFolderTarget.fullPath, newName);
      setRenameFolderTarget(null);
      await refreshActiveWorkspace();
      addToast(
        'success',
        'Nama folder berhasil diubah',
        `Folder "${oldName}" telah diubah menjadi "${newName}".`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengubah nama folder.';
      addToast('error', 'Gagal mengubah nama folder', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleConfirmDeleteFolder = async () => {
    if (!selectedBucketId || !deleteFolderTarget) return;
    setIsSubmittingModal(true);
    try {
      const folderName = deleteFolderTarget.name;
      await deleteFolderWithContents(selectedBucketId, deleteFolderTarget.fullPath);
      setDeleteFolderTarget(null);
      await refreshActiveWorkspace();
      addToast(
        'success',
        'Folder berhasil dihapus',
        `Folder "${folderName}" beserta seluruh isinya telah dihapus.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus folder.';
      addToast('error', 'Gagal menghapus folder', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleConfirmDeleteBucket = async (targetBucketId: string) => {
    if (!targetBucketId) return;
    setIsSubmittingModal(true);
    try {
      await deleteBucketWithContents(targetBucketId);
      setIsDeleteBucketOpen(false);
      if (targetBucketId === selectedBucketId) {
        setCurrentPath('');
        setAllBucketEntries(null);
        await loadBuckets();
      } else {
        await loadBuckets(selectedBucketId);
      }
      addToast(
        'success',
        'Bucket berhasil dihapus',
        `Bucket "${targetBucketId}" beserta isinya telah dihapus.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus bucket.';
      addToast('error', 'Gagal menghapus bucket', message);
    } finally {
      setIsSubmittingModal(false);
    }
  };

  const handleDownloadFile = async (entry: StorageEntry) => {
    if (!selectedBucketId) return;
    setDownloadingPath(entry.fullPath);
    try {
      await downloadFileFromBucket(selectedBucketId, entry.fullPath, entry.name);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengunduh file.';
      addToast('error', `Gagal mengunduh ${entry.name}`, message);
    } finally {
      setDownloadingPath(null);
    }
  };

  // Drag-and-drop handlers
  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    if (isUploading || !selectedBucketId) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleProcessUpload(e.dataTransfer.files);
    }
  };

  const selectedBucket = useMemo(
    () => buckets.find((b) => b.id === selectedBucketId) ?? null,
    [buckets, selectedBucketId]
  );

  const pathSegments = useMemo(
    () => (currentPath ? currentPath.split('/').filter(Boolean) : []),
    [currentPath]
  );

  const dropTargetLabel = useMemo(() => {
    if (!selectedBucket) return '';
    return currentPath ? `${selectedBucket.name}/${currentPath}/` : `${selectedBucket.name}/`;
  }, [selectedBucket, currentPath]);

  const isSearching = searchQuery.trim().length > 0;

  const displayedEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return entries;

    const source = allBucketEntries ?? entries;
    return source.filter((item) => item.name.toLowerCase().includes(query));
  }, [searchQuery, entries, allBucketEntries]);

  return (
    <div className="flex h-screen w-full flex-row overflow-hidden bg-[#F4F7F6] text-slate-900">
      {/* Sidebar Kiri (Permanen >= 768px, Drawer < 768px) */}
      <Sidebar
        buckets={buckets}
        selectedBucketId={selectedBucketId}
        isLoadingBuckets={isLoadingBuckets}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
      />

      {/* Area Kerja Kanan */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F4F7F6]">
        {/* Header & Toolbar Responsif */}
        <header className="shrink-0 px-4 pt-4 pb-3 sm:px-6 sm:pt-6 sm:pb-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
            {/* Sisi Kiri: Tombol Menu Mobile (≡) + Nama Bucket Aktif / Breadcrumb */}
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Buka daftar bucket"
                className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {selectedBucket ? (
                <nav
                  aria-label="Breadcrumb navigasi"
                  className="flex min-w-0 flex-wrap items-center gap-1.5 text-base font-bold text-[#0D7A5F]"
                >
                  <button
                    type="button"
                    onClick={() => setCurrentPath('')}
                    className={`truncate text-left transition-opacity hover:opacity-80 ${
                      currentPath !== '' ? 'underline decoration-[#0D7A5F]/40 underline-offset-4' : ''
                    }`}
                  >
                    {selectedBucket.name}
                  </button>

                  {pathSegments.map((segment, index) => {
                    const targetPath = pathSegments.slice(0, index + 1).join('/');
                    const isLast = index === pathSegments.length - 1;
                    return (
                      <React.Fragment key={targetPath}>
                        <span className="text-[#0D7A5F]/60">/</span>
                        <button
                          type="button"
                          onClick={() => setCurrentPath(targetPath)}
                          disabled={isLast}
                          className={`truncate ${
                            isLast
                              ? 'cursor-default text-[#0D7A5F]'
                              : 'text-[#0D7A5F] hover:opacity-80 underline decoration-[#0D7A5F]/40 underline-offset-4'
                          }`}
                        >
                          {segment}
                        </button>
                      </React.Fragment>
                    );
                  })}

                  {currentPath !== '' && (
                    <button
                      type="button"
                      onClick={() => setCurrentPath('')}
                      className="ml-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      Kembali ke root
                    </button>
                  )}
                </nav>
              ) : (
                <span className="text-base font-bold text-[#0D7A5F]">
                  {isLoadingBuckets ? 'Memuat bucket...' : 'Belum ada bucket'}
                </span>
              )}
            </div>

            {/* Sisi Kanan: Search + Folder baru + Unggah file + Hapus bucket */}
            {selectedBucket && (
              <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-2.5 md:shrink-0">
                <div className="relative w-full sm:w-48 lg:w-56">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama..."
                    aria-label="Cari nama folder atau file"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 pr-7 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0D7A5F] focus:outline-none focus:ring-2 focus:ring-[#0D7A5F]/15"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Hapus kata kunci pencarian"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsCreateFolderOpen(true)}
                  disabled={isUploading}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Folder baru
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7A5F] px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#0A634D] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isUploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isUploading ? 'Mengunggah...' : 'Unggah file'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsDeleteBucketOpen(true)}
                  disabled={isUploading || buckets.length === 0}
                  className="rounded-lg border border-red-200 bg-red-50/60 px-3.5 py-1.5 text-sm font-medium text-[#DC2626] transition-colors hover:bg-red-100/70 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Hapus bucket
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ALLOWED_ACCEPT_ATTR}
                  onChange={(e) => {
                    if (e.target.files) {
                      handleProcessUpload(e.target.files);
                    }
                  }}
                  className="hidden"
                />
              </div>
            )}
          </div>
        </header>

        {/* Area Konten Utama */}
        <main className="flex-1 overflow-y-auto px-4 pb-6 sm:px-6">
          {!selectedBucket ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white/70 px-6 py-16 text-center">
              {isLoadingBuckets ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-[#0D7A5F]" />
                  <p className="mt-3 text-sm text-slate-600">Menghubungkan ke Supabase Storage...</p>
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-600">
                    Belum ada bucket penyimpanan. Klik "Buat bucket" di sidebar untuk memulai.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCreateBucketOpen(true)}
                    className="mt-4 rounded-lg bg-[#0D7A5F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0A634D]"
                  >
                    Buat bucket
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Zona Drag-and-Drop Minimalis */}
              <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex items-center justify-center rounded-xl border border-dashed px-6 py-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[#0D7A5F] ${
                  isDragging
                    ? 'border-[#0D7A5F] bg-[#E6F4F0]/70'
                    : 'border-slate-300 bg-transparent hover:border-slate-400 hover:bg-white/50'
                } ${isUploading ? 'cursor-wait opacity-75' : 'cursor-pointer'}`}
              >
                <p className="text-xs text-slate-500">
                  {isUploading ? (
                    <span className="inline-flex items-center gap-2 font-medium text-[#0D7A5F]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Sedang mengunggah file ke Supabase Storage...
                    </span>
                  ) : (
                    `Seret file ke sini untuk mengunggah ke ${dropTargetLabel}`
                  )}
                </p>
              </div>

              {/* Info Pencarian Lintas Folder */}
              {isSearching && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Hasil pencarian untuk{' '}
                    <span className="font-medium text-slate-800">"{searchQuery.trim()}"</span> di{' '}
                    {selectedBucket.name}
                    {!isLoadingSearchIndex && (
                      <>
                        {' '}
                        · <span className="tabular-nums">{displayedEntries.length}</span> item
                      </>
                    )}
                  </span>
                  {isLoadingSearchIndex && (
                    <span className="inline-flex items-center gap-1.5 text-[#0D7A5F]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Menelusuri subfolder...
                    </span>
                  )}
                </div>
              )}

              {/* Area Daftar Isi / Kosong */}
              {isLoadingEntries ||
              (isSearching && isLoadingSearchIndex && allBucketEntries === null) ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 animate-pulse"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-slate-100" />
                        <div className="h-3.5 w-44 rounded bg-slate-200" />
                      </div>
                      <div className="h-3.5 w-20 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : displayedEntries.length === 0 ? (
                <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white/50 px-6 py-12 text-center">
                  {isSearching ? (
                    <div className="space-y-2">
                      <p className="text-sm text-slate-500">
                        Tidak ada folder atau file yang cocok dengan "{searchQuery.trim()}".
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-semibold text-[#0D7A5F] hover:underline"
                      >
                        Reset pencarian
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      Folder ini kosong. Unggah file atau buat folder baru.
                    </p>
                  )}
                </div>
              ) : (
                <section
                  aria-label="Daftar folder dan file"
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="min-w-[220px] py-2.5 pl-4 pr-3 sm:pl-5">Nama</th>
                          <th className="px-3 py-2.5">Jenis</th>
                          <th className="px-3 py-2.5 text-right">Ukuran</th>
                          <th className="px-3 py-2.5 text-right">Tanggal Unggah</th>
                          <th className="py-2.5 pl-3 pr-4 text-right sm:pr-5">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {displayedEntries.map((entry) => {
                          const isFolder = entry.kind === 'folder';
                          const isDownloadingThis = downloadingPath === entry.fullPath;
                          return (
                            <tr
                              key={`${entry.kind}-${entry.fullPath}`}
                              className={`transition-colors hover:bg-slate-50/80 ${
                                isFolder ? 'cursor-pointer' : ''
                              }`}
                              onClick={() => {
                                if (isFolder) {
                                  setSearchQuery('');
                                  setCurrentPath(entry.fullPath);
                                }
                              }}
                            >
                              <td className="py-3 pl-4 pr-3 sm:pl-5">
                                <div className="flex min-w-0 items-center gap-3">
                                  <FileTypeIcon kind={entry.kind} fileName={entry.name} />
                                  <div className="min-w-0">
                                    <p
                                      className={`truncate font-medium ${
                                        isFolder
                                          ? 'text-slate-900 hover:text-[#0D7A5F]'
                                          : 'text-slate-900'
                                      }`}
                                    >
                                      {entry.name}
                                    </p>
                                    {isSearching && entry.parentPath && (
                                      <p className="truncate font-mono text-xs text-slate-400">
                                        /{entry.parentPath}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">
                                {getFileTypeLabel(entry.kind, entry.name)}
                              </td>

                              <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                                {isFolder ? '-' : formatBytes(entry.sizeBytes)}
                              </td>

                              <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                                {isFolder ? '-' : formatUploadDate(entry.updatedAt)}
                              </td>

                              <td
                                className="whitespace-nowrap py-3 pl-3 pr-4 text-right sm:pr-5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isFolder ? (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSearchQuery('');
                                        setCurrentPath(entry.fullPath);
                                      }}
                                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                                    >
                                      Buka folder
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRenameFolderTarget(entry)}
                                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 whitespace-nowrap"
                                    >
                                      Ubah nama
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteFolderTarget(entry)}
                                      className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-[#DC2626] transition-colors hover:bg-red-50 whitespace-nowrap"
                                    >
                                      Hapus
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {entry.publicUrl && (
                                      <a
                                        href={entry.publicUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                                      >
                                        Lihat
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadFile(entry)}
                                      disabled={isDownloadingThis}
                                      className="inline-flex items-center gap-1 rounded-md bg-[#0D7A5F] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#0A634D] disabled:opacity-60 whitespace-nowrap"
                                    >
                                      {isDownloadingThis && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      Unduh
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteFileTarget(entry)}
                                      className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-[#DC2626] transition-colors hover:bg-red-50 whitespace-nowrap"
                                    >
                                      Hapus file
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <CreateBucketModal
        open={isCreateBucketOpen}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      {selectedBucket && (
        <CreateFolderModal
          open={isCreateFolderOpen}
          bucketName={selectedBucket.name}
          currentPath={currentPath}
          isSubmitting={isSubmittingModal}
          onClose={() => setIsCreateFolderOpen(false)}
          onSubmit={handleCreateFolder}
        />
      )}

      <DeleteBucketModal
        open={isDeleteBucketOpen}
        buckets={buckets}
        defaultBucketId={selectedBucketId}
        isSubmitting={isSubmittingModal}
        onClose={() => setIsDeleteBucketOpen(false)}
        onConfirm={handleConfirmDeleteBucket}
      />

      <RenameFolderModal
        open={renameFolderTarget !== null}
        currentName={renameFolderTarget?.name ?? ''}
        isSubmitting={isSubmittingModal}
        onClose={() => setRenameFolderTarget(null)}
        onSubmit={handleConfirmRenameFolder}
      />

      <ConfirmDeleteModal
        open={deleteFolderTarget !== null}
        title="Hapus folder"
        description={
          deleteFolderTarget
            ? `Apakah Anda yakin ingin menghapus folder "${deleteFolderTarget.name}"? Seluruh file dan subfolder di dalamnya akan dihapus permanen dari Supabase Storage.`
            : ''
        }
        confirmLabel="Hapus folder"
        isSubmitting={isSubmittingModal}
        onClose={() => setDeleteFolderTarget(null)}
        onConfirm={handleConfirmDeleteFolder}
      />

      <ConfirmDeleteModal
        open={deleteFileTarget !== null}
        title="Hapus file"
        description={
          deleteFileTarget
            ? `Apakah Anda yakin ingin menghapus file "${deleteFileTarget.name}" secara permanen dari Supabase Storage?`
            : ''
        }
        confirmLabel="Hapus file"
        isSubmitting={isSubmittingModal}
        onClose={() => setDeleteFileTarget(null)}
        onConfirm={handleConfirmDeleteFile}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

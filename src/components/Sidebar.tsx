import { X } from 'lucide-react';
import { formatBytes } from '@/src/services/storageService';
import { BucketSummary } from '@/src/types/storage';

interface SidebarProps {
  buckets: BucketSummary[];
  selectedBucketId: string | null;
  isLoadingBuckets: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
}

export function Sidebar({
  buckets,
  selectedBucketId,
  isLoadingBuckets,
  isOpenMobile,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
}: SidebarProps) {
  const totalBytes = buckets.reduce((acc, b) => acc + b.totalBytes, 0);

  const sidebarContent = (
    <div className="flex h-full w-[250px] shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* Judul Aplikasi + Tombol Tutup di Mobile */}
      <div className="flex items-center justify-between gap-2 px-5 pt-6 pb-4">
        <h1 className="text-lg font-bold tracking-tight text-slate-900">Bucket Storage</h1>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu sidebar"
          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 md:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Tombol Utama Buat Bucket */}
      <div className="px-5 pb-4">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenCreateBucket();
          }}
          className="w-full rounded-lg bg-[#0D7A5F] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A634D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7A5F] whitespace-nowrap"
        >
          Buat bucket
        </button>
      </div>

      {/* Daftar Bucket */}
      <nav aria-label="Daftar Bucket" className="flex-1 overflow-y-auto px-3 pb-4">
        {isLoadingBuckets && buckets.length === 0 ? (
          <div className="space-y-1.5 px-2 pt-1">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="flex h-9 items-center justify-between rounded-lg bg-slate-100/80 px-3 animate-pulse"
              >
                <div className="h-3.5 w-28 rounded bg-slate-200" />
                <div className="h-3 w-4 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <p className="px-2 py-3 text-xs text-slate-400">Belum ada bucket.</p>
        ) : (
          <ul className="space-y-1">
            {buckets.map((bucket) => {
              const isSelected = bucket.id === selectedBucketId;
              return (
                <li key={bucket.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBucket(bucket.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#0D7A5F] ${
                      isSelected
                        ? 'bg-[#E6F4F0] font-semibold text-[#0D7A5F]'
                        : 'font-medium text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{bucket.name}</span>
                    <span
                      className={`shrink-0 font-mono text-xs tabular-nums ${
                        isSelected ? 'font-semibold text-[#0D7A5F]' : 'text-slate-400'
                      }`}
                    >
                      {bucket.fileCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>

      {/* Ringkasan Kapasitas Terpakai */}
      <div className="border-t border-slate-200/80 px-5 py-4">
        <p className="text-xs text-slate-500 tabular-nums">
          Total terpakai: {formatBytes(totalBytes, true)} di {buckets.length} bucket
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Permanen Desktop & Tablet (md ke atas) */}
      <aside className="hidden h-full md:flex md:shrink-0">{sidebarContent}</aside>

      {/* Drawer Slide-Over Mobile (< 768px) */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full shadow-xl">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}

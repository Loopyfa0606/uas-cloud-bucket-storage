import { supabase } from '@/src/lib/supabase';
import {
  ALLOWED_EXTENSIONS,
  BucketSummary,
  EMPTY_FOLDER_PLACEHOLDER,
  StorageEntry,
} from '@/src/types/storage';

const PAGE_LIMIT = 1000;

/**
 * Normalizes bucket names to lowercase letters (a-z), numbers (0-9), and hyphens (-).
 */
export function sanitizeBucketName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

/**
 * Normalizes folder names by removing path separators and trimming whitespace.
 */
export function sanitizeFolderName(raw: string): string {
  return raw.trim().replace(/[/\\]+/g, '').replace(/^\.+|\.+$/g, '');
}

export function isAllowedFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx === -1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function formatBytes(bytes: number, forceKbMin = false): string {
  if (bytes <= 0) {
    return forceKbMin ? '0 KB' : '0 B';
  }
  if (!forceKbMin && bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toLocaleString('id-ID', {
      minimumFractionDigits: kb < 10 ? 1 : 0,
      maximumFractionDigits: 1,
    })} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} GB`;
}

export function formatUploadDate(isoDate: string | null): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function listPrefixPaginated(bucketId: string, prefix: string) {
  const allItems: Awaited<ReturnType<ReturnType<typeof supabase.storage.from>['list']>>['data'] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.storage.from(bucketId).list(prefix, {
      limit: PAGE_LIMIT,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) {
      throw new Error(error.message);
    }

    const batch = data ?? [];
    allItems.push(...batch);

    if (batch.length < PAGE_LIMIT) {
      break;
    }
    offset += PAGE_LIMIT;
  }

  return allItems;
}

interface RecursiveWalkResult {
  realFilesCount: number;
  totalBytes: number;
  allObjectPaths: string[];
  entries: StorageEntry[];
}

async function walkBucketRecursive(
  bucketId: string,
  prefix = '',
  collectEntries = false
): Promise<RecursiveWalkResult> {
  const items = await listPrefixPaginated(bucketId, prefix);

  let realFilesCount = 0;
  let totalBytes = 0;
  const allObjectPaths: string[] = [];
  const entries: StorageEntry[] = [];

  const subFolderPrefixes: string[] = [];

  for (const item of items) {
    const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
    const isFolder = item.id === null;

    if (isFolder) {
      subFolderPrefixes.push(fullPath);
      if (collectEntries) {
        entries.push({
          kind: 'folder',
          name: item.name,
          fullPath,
          parentPath: prefix,
          sizeBytes: 0,
          updatedAt: item.updated_at ?? item.created_at ?? null,
          mimeType: null,
        });
      }
      continue;
    }

    allObjectPaths.push(fullPath);

    if (item.name === EMPTY_FOLDER_PLACEHOLDER) {
      continue;
    }

    const size = typeof item.metadata?.size === 'number' ? item.metadata.size : 0;
    realFilesCount += 1;
    totalBytes += size;

    if (collectEntries) {
      const { data: urlData } = supabase.storage.from(bucketId).getPublicUrl(fullPath);
      entries.push({
        kind: 'file',
        name: item.name,
        fullPath,
        parentPath: prefix,
        sizeBytes: size,
        updatedAt: item.updated_at ?? item.created_at ?? null,
        mimeType: typeof item.metadata?.mimetype === 'string' ? item.metadata.mimetype : null,
        publicUrl: urlData.publicUrl,
      });
    }
  }

  if (subFolderPrefixes.length > 0) {
    const subResults = await Promise.all(
      subFolderPrefixes.map((subPrefix) => walkBucketRecursive(bucketId, subPrefix, collectEntries))
    );
    for (const sub of subResults) {
      realFilesCount += sub.realFilesCount;
      totalBytes += sub.totalBytes;
      allObjectPaths.push(...sub.allObjectPaths);
      if (collectEntries) {
        entries.push(...sub.entries);
      }
    }
  }

  return { realFilesCount, totalBytes, allObjectPaths, entries };
}

export async function fetchBucketsWithStats(): Promise<BucketSummary[]> {
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    throw new Error(error.message);
  }

  const list = buckets ?? [];
  const summaries = await Promise.all(
    list.map(async (bucket) => {
      try {
        const stats = await walkBucketRecursive(bucket.id, '', false);
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          createdAt: bucket.created_at,
          fileCount: stats.realFilesCount,
          totalBytes: stats.totalBytes,
        };
      } catch {
        return {
          id: bucket.id,
          name: bucket.name,
          public: bucket.public,
          createdAt: bucket.created_at,
          fileCount: 0,
          totalBytes: 0,
        };
      }
    })
  );

  return summaries.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export async function listFolderEntries(
  bucketId: string,
  currentPath: string
): Promise<StorageEntry[]> {
  const items = await listPrefixPaginated(bucketId, currentPath);
  const folders: StorageEntry[] = [];
  const files: StorageEntry[] = [];

  for (const item of items) {
    const isFolder = item.id === null;
    const fullPath = currentPath ? `${currentPath}/${item.name}` : item.name;

    if (isFolder) {
      folders.push({
        kind: 'folder',
        name: item.name,
        fullPath,
        parentPath: currentPath,
        sizeBytes: 0,
        updatedAt: item.updated_at ?? item.created_at ?? null,
        mimeType: null,
      });
      continue;
    }

    if (item.name === EMPTY_FOLDER_PLACEHOLDER) {
      continue;
    }

    const size = typeof item.metadata?.size === 'number' ? item.metadata.size : 0;
    const { data: urlData } = supabase.storage.from(bucketId).getPublicUrl(fullPath);

    files.push({
      kind: 'file',
      name: item.name,
      fullPath,
      parentPath: currentPath,
      sizeBytes: size,
      updatedAt: item.updated_at ?? item.created_at ?? null,
      mimeType: typeof item.metadata?.mimetype === 'string' ? item.metadata.mimetype : null,
      publicUrl: urlData.publicUrl,
    });
  }

  folders.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  files.sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return [...folders, ...files];
}

export async function listAllEntriesInBucket(bucketId: string): Promise<StorageEntry[]> {
  const result = await walkBucketRecursive(bucketId, '', true);
  const folders = result.entries
    .filter((entry) => entry.kind === 'folder')
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  const files = result.entries
    .filter((entry) => entry.kind === 'file')
    .sort((a, b) => a.name.localeCompare(b.name, 'id'));

  return [...folders, ...files];
}

export async function createBucket(name: string): Promise<void> {
  const { error } = await supabase.storage.createBucket(name, { public: true });
  if (error) {
    throw new Error(error.message);
  }
}

export async function createFolder(
  bucketId: string,
  currentPath: string,
  folderName: string
): Promise<void> {
  const cleanName = sanitizeFolderName(folderName);
  if (!cleanName) {
    throw new Error('Nama folder tidak valid.');
  }

  const targetPath = currentPath
    ? `${currentPath}/${cleanName}/${EMPTY_FOLDER_PLACEHOLDER}`
    : `${cleanName}/${EMPTY_FOLDER_PLACEHOLDER}`;

  const emptyBlob = new Blob([''], { type: 'text/plain' });
  const { error } = await supabase.storage.from(bucketId).upload(targetPath, emptyBlob, {
    upsert: true,
    contentType: 'text/plain',
  });

  if (error) {
    throw new Error(error.message);
  }
}

export interface UploadBatchResult {
  uploaded: string[];
  rejected: string[];
  errors: { name: string; message: string }[];
}

export async function uploadFiles(
  bucketId: string,
  currentPath: string,
  files: File[]
): Promise<UploadBatchResult> {
  const uploaded: string[] = [];
  const rejected: string[] = [];
  const errors: { name: string; message: string }[] = [];

  for (const file of files) {
    if (!isAllowedFile(file.name)) {
      rejected.push(file.name);
      continue;
    }

    const targetPath = currentPath ? `${currentPath}/${file.name}` : file.name;
    const { error } = await supabase.storage.from(bucketId).upload(targetPath, file, {
      upsert: true,
    });

    if (error) {
      errors.push({ name: file.name, message: error.message });
    } else {
      uploaded.push(file.name);
    }
  }

  return { uploaded, rejected, errors };
}

export async function deleteFile(bucketId: string, fullPath: string): Promise<void> {
  const { error } = await supabase.storage.from(bucketId).remove([fullPath]);
  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteBucketWithContents(bucketId: string): Promise<void> {
  const walk = await walkBucketRecursive(bucketId, '', false);

  if (walk.allObjectPaths.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < walk.allObjectPaths.length; i += chunkSize) {
      const chunk = walk.allObjectPaths.slice(i, i + chunkSize);
      const { error: removeError } = await supabase.storage.from(bucketId).remove(chunk);
      if (removeError) {
        throw new Error(`Gagal mengosongkan isi bucket: ${removeError.message}`);
      }
    }
  }

  const { error: deleteError } = await supabase.storage.deleteBucket(bucketId);
  if (deleteError) {
    throw new Error(deleteError.message);
  }
}

export async function renameFolder(
  bucketId: string,
  oldFolderPath: string,
  newFolderName: string
): Promise<string> {
  const cleanName = sanitizeFolderName(newFolderName);
  if (!cleanName) {
    throw new Error('Nama folder baru tidak valid.');
  }

  const lastSlashIdx = oldFolderPath.lastIndexOf('/');
  const parentPrefix = lastSlashIdx !== -1 ? oldFolderPath.slice(0, lastSlashIdx) : '';
  const newFolderPath = parentPrefix ? `${parentPrefix}/${cleanName}` : cleanName;

  if (newFolderPath === oldFolderPath) {
    return newFolderPath;
  }

  const walk = await walkBucketRecursive(bucketId, oldFolderPath, false);

  if (walk.allObjectPaths.length === 0) {
    const emptyBlob = new Blob([''], { type: 'text/plain' });
    const { error } = await supabase.storage
      .from(bucketId)
      .upload(`${newFolderPath}/${EMPTY_FOLDER_PLACEHOLDER}`, emptyBlob, {
        upsert: true,
        contentType: 'text/plain',
      });
    if (error) {
      throw new Error(error.message);
    }
    return newFolderPath;
  }

  for (const oldPath of walk.allObjectPaths) {
    const relativeSuffix = oldPath.slice(oldFolderPath.length);
    const newPath = `${newFolderPath}${relativeSuffix}`;
    const { error: moveError } = await supabase.storage.from(bucketId).move(oldPath, newPath);
    if (moveError) {
      throw new Error(moveError.message);
    }
  }

  return newFolderPath;
}

export async function deleteFolderWithContents(
  bucketId: string,
  folderPath: string
): Promise<void> {
  const walk = await walkBucketRecursive(bucketId, folderPath, false);

  if (walk.allObjectPaths.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < walk.allObjectPaths.length; i += chunkSize) {
      const chunk = walk.allObjectPaths.slice(i, i + chunkSize);
      const { error } = await supabase.storage.from(bucketId).remove(chunk);
      if (error) {
        throw new Error(error.message);
      }
    }
  }
}

export async function downloadFileFromBucket(
  bucketId: string,
  fullPath: string,
  fileName: string
): Promise<void> {
  const { data, error } = await supabase.storage.from(bucketId).download(fullPath);

  if (!error && data) {
    const blobUrl = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    return;
  }

  // Fallback using Supabase getPublicUrl with download: true
  const { data: urlData } = supabase.storage
    .from(bucketId)
    .getPublicUrl(fullPath, { download: fileName });

  if (!urlData?.publicUrl) {
    throw new Error(error?.message || 'Gagal mengunduh file.');
  }

  const response = await fetch(urlData.publicUrl);
  if (!response.ok) {
    throw new Error(error?.message || 'Gagal mengunduh file dari Supabase Storage.');
  }
  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}



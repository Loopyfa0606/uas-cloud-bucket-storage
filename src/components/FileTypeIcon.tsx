import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
} from 'lucide-react';
import { getFileExtension } from '@/src/services/storageService';

interface FileTypeIconProps {
  kind: 'folder' | 'file';
  fileName: string;
}

export function getFileTypeLabel(kind: 'folder' | 'file', fileName: string): string {
  if (kind === 'folder') return 'Folder';
  const ext = getFileExtension(fileName);
  switch (ext) {
    case 'pdf':
      return 'Dokumen PDF';
    case 'docx':
      return 'Dokumen Word';
    case 'xlsx':
      return 'Spreadsheet Excel';
    case 'jpg':
    case 'jpeg':
      return 'Gambar JPG';
    case 'png':
      return 'Gambar PNG';
    default:
      return ext ? `File ${ext.toUpperCase()}` : 'File';
  }
}

export function FileTypeIcon({ kind, fileName }: FileTypeIconProps) {
  if (kind === 'folder') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200/70">
        <Folder className="h-4.5 w-4.5 fill-amber-500/20" strokeWidth={1.9} />
      </div>
    );
  }

  const ext = getFileExtension(fileName);

  if (ext === 'pdf') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-200/70">
        <FileText className="h-4.5 w-4.5" strokeWidth={1.9} />
      </div>
    );
  }

  if (ext === 'docx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-200/70">
        <FileText className="h-4.5 w-4.5" strokeWidth={1.9} />
      </div>
    );
  }

  if (ext === 'xlsx') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200/70">
        <FileSpreadsheet className="h-4.5 w-4.5" strokeWidth={1.9} />
      </div>
    );
  }

  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200/70">
        <FileImage className="h-4.5 w-4.5" strokeWidth={1.9} />
      </div>
    );
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 border border-slate-200/80">
      <File className="h-4.5 w-4.5" strokeWidth={1.9} />
    </div>
  );
}

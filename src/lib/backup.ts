import { getBlob, putBlob } from '@/lib/db';
import { loadFinds, saveFinds } from '@/lib/storage';
import type { FindItem } from '@/types';

interface BackupFile {
  app: 'DetektorLog';
  version: 1;
  exportedAt: string;
  finds: FindItem[];
  blobs: { id: string; data: string }[];
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result);
      resolve(res.slice(res.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(b64: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes]);
}

export async function buildBackup(): Promise<BackupFile> {
  const finds = loadFinds() ?? [];
  const ids = new Set<string>();
  for (const f of finds) {
    if (f.photoId) ids.add(f.photoId);
    if (f.audioId) ids.add(f.audioId);
    if (f.videoId) ids.add(f.videoId);
  }
  const blobs: { id: string; data: string }[] = [];
  for (const id of ids) {
    const blob = await getBlob(id);
    if (blob) blobs.push({ id, data: await blobToBase64(blob) });
  }
  return {
    app: 'DetektorLog',
    version: 1,
    exportedAt: new Date().toISOString(),
    finds,
    blobs,
  };
}

export function downloadBackup(backup: BackupFile): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `detektorlog-backup-${backup.exportedAt.slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function restoreBackup(file: File): Promise<number> {
  const parsed: unknown = JSON.parse(await file.text());
  if (typeof parsed !== 'object' || parsed === null) throw new Error('bad backup');
  const data = parsed as Partial<BackupFile>;
  if (!Array.isArray(data.finds) || !Array.isArray(data.blobs)) throw new Error('bad backup');

  for (const b of data.blobs) {
    if (typeof b?.id !== 'string' || typeof b?.data !== 'string') continue;
    await putBlob(b.id, base64ToBlob(b.data));
  }

  const current = loadFinds() ?? [];
  const byId = new Map(current.map((f) => [f.id, f]));
  let added = 0;
  for (const f of data.finds) {
    if (typeof f?.id !== 'string' || typeof f?.name !== 'string') continue;
    if (!byId.has(f.id)) {
      byId.set(f.id, f);
      added++;
    }
  }
  saveFinds([...byId.values()]);
  return added;
}

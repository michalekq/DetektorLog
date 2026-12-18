import type { FindItem } from '@/types';

const KEY = 'detektorlog.finds.v1';

export function loadFinds(): FindItem[] | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveFinds(finds: FindItem[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(finds));
  } catch (e) {
    console.error('Failed to save finds', e);
  }
}

/** New users start with a completely empty collection. */
export function loadFindsOrEmpty(): FindItem[] {
  return loadFinds() ?? [];
}

export const SEED_PHOTO_URLS: Record<string, string> = {};

export interface CachedArea {
  id: string;
  name: string;
  south: number;
  west: number;
  north: number;
  east: number;
}

const KEY = 'detektorlog.offlineAreas';

export function loadCachedAreas(): CachedArea[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedArea(area: CachedArea): void {
  try {
    const next = [area, ...loadCachedAreas()].slice(0, 20);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
}

export function removeCachedArea(id: string): CachedArea[] {
  const next = loadCachedAreas().filter((a) => a.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
  return next;
}

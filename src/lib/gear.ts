export interface Gear {
  id: string;
  detector: string;
  coil: string;
}

const KEY = 'detektorlog.gear';
const ACTIVE_KEY = 'detektorlog.gear.active';

export function loadGear(): Gear[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (g): g is Gear =>
        typeof g?.id === 'string' && typeof g?.detector === 'string' && typeof g?.coil === 'string'
    );
  } catch {
    return [];
  }
}

export function saveGear(gear: Gear[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(gear));
  } catch {
    // storage unavailable
  }
}

export function loadActiveGearId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveGearId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // storage unavailable
  }
}

export function gearLabel(g: Gear): string {
  return `${g.detector} – ${g.coil}`;
}

export function addGear(detector: string, coil: string): Gear {
  const gear: Gear = {
    id: `${Date.now().toString(36)}-g-${Math.random().toString(36).slice(2, 6)}`,
    detector: detector.trim(),
    coil: coil.trim(),
  };
  const all = [...loadGear(), gear];
  saveGear(all);
  saveActiveGearId(gear.id);
  return gear;
}

export function removeGear(id: string): void {
  saveGear(loadGear().filter((g) => g.id !== id));
  if (loadActiveGearId() === id) saveActiveGearId(null);
}

export type Category = 'Moneta' | 'Guzik' | 'Militaria' | 'Biżuteria' | 'Inne';
export type Terrain = 'Pole' | 'Las' | 'Łąka';

export const CATEGORIES: Category[] = ['Moneta', 'Guzik', 'Militaria', 'Biżuteria', 'Inne'];
export const TERRAINS: Terrain[] = ['Pole', 'Las', 'Łąka'];

export interface FindItem {
  id: string;
  name: string;
  category: Category;
  vdi: number;
  depthCm: number;
  terrain: Terrain;
  note: string;
  photoId?: string;
  audioId?: string;
  videoId?: string;
  audioDuration?: number;
  lat?: number;
  lon?: number;
  createdAt: string; // ISO
  updatedAt: string;
}

export const CATEGORY_META: Record<Category, { icon: string; color: string }> = {
  Moneta: { icon: '🪙', color: '#D4AF37' },
  Guzik: { icon: '🎖️', color: '#54a45f' },
  Militaria: { icon: '🛡️', color: '#e06c5a' },
  Biżuteria: { icon: '💎', color: '#7cc4f0' },
  Inne: { icon: '📦', color: '#a8a29e' },
};

export interface MetalHint {
  label: string;
  color: string;
}

/** VDI → metal / militaria hint, per spec. */
export function metalFromVdi(vdi: number): MetalHint {
  if (vdi <= 15) return { label: 'Żelazo / Stal / Militaria', color: '#9ca3af' };
  if (vdi <= 35) return { label: 'Folia / Cienkie srebro / Złoto / Małe odznaki', color: '#EED88A' };
  if (vdi <= 60) return { label: 'Brąz / Mosiądz / Ołów / Łuski i guziki wojskowe', color: '#cd8f52' };
  if (vdi <= 85) return { label: 'Miedź / Srebro / Monety / Klamry', color: '#e3b06e' };
  return { label: 'Duże srebro / Gruba miedź / Duże przedmioty kolorowe', color: '#7cc4f0' };
}

/** Short example list shown under the VDI hint. */
export function metalExamples(vdi: number): string {
  if (vdi <= 15) return 'np. hełm, bagnet, nóż, elementy broni, odłamki';
  if (vdi <= 35) return 'np. małe odznaki, cienkie srebra, drobne złoto';
  if (vdi <= 60) return 'np. łuski, guziki wojskowe, plomby ołowiane';
  if (vdi <= 85) return 'np. monety, klamry, przedmioty miedziane i srebrne';
  return 'np. duże srebra, gruba miedź, duże przedmioty kolorowe';
}

export const FREE_PLAN_LIMIT = 25;

/** First 3 seed finds use legacy seeds without meta; limit counts all finds. */
export function isProUnlocked(): boolean {
  try {
    return localStorage.getItem('detektorlog.pro') === '1';
  } catch {
    return false;
  }
}

export function setProUnlocked(value: boolean): void {
  try {
    if (value) localStorage.setItem('detektorlog.pro', '1');
    else localStorage.removeItem('detektorlog.pro');
  } catch {
    // storage unavailable; PRO stays session-only
  }
}

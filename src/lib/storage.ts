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

const SEED: FindItem[] = [
  {
    id: 'seed-boratynka',
    name: 'Boratynka 1666',
    category: 'Moneta',
    vdi: 68,
    depthCm: 14,
    terrain: 'Pole',
    note: 'Mały miedzian szóstak Jana Kazimierza, ładna patyna, czytelna data.',
    photoId: undefined,
    audioId: undefined,
    lat: 52.2318,
    lon: 20.9872,
    createdAt: '2026-12-14T09:32:00.000Z',
    updatedAt: '2026-12-14T09:32:00.000Z',
  },
  {
    id: 'seed-guzik',
    name: 'Guzik wojskowy z orłem',
    category: 'Guzik',
    vdi: 48,
    depthCm: 18,
    terrain: 'Las',
    note: 'Dwudziestka z orłem koronowanym, mosiądz, ślady pozłoty przy rantach.',
    photoId: undefined,
    audioId: undefined,
    lat: 52.0908,
    lon: 21.0142,
    createdAt: '2026-12-13T14:05:00.000Z',
    updatedAt: '2026-12-13T14:05:00.000Z',
  },
  {
    id: 'seed-plomba',
    name: 'Stara plomba ołowiana',
    category: 'Inne',
    vdi: 42,
    depthCm: 22,
    terrain: 'Łąka',
    note: 'Plomba towarowa, napisy słabo czytelne, do analizy.',
    photoId: undefined,
    audioId: undefined,
    lat: 52.542,
    lon: 20.7215,
    createdAt: '2026-12-11T11:48:00.000Z',
    updatedAt: '2026-12-11T11:48:00.000Z',
  },
];

export function seedFindsIfEmpty(): FindItem[] {
  const existing = loadFinds();
  if (existing) return existing;
  saveFinds(SEED);
  return SEED;
}

export const SEED_PHOTO_URLS: Record<string, string> = {
  'seed-boratynka':
    'https://images.pexels.com/photos/15954089/pexels-photo-15954089.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'seed-guzik':
    'https://images.pexels.com/photos/39296005/pexels-photo-39296005.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  'seed-plomba':
    'https://images.pexels.com/photos/18969286/pexels-photo-18969286.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
};

export type Category = 'Moneta' | 'Guzik' | 'Militaria' | 'Biżuteria' | 'Inne';
export type Terrain = 'Pole' | 'Las' | 'Łąka';

export type Lang = 'pl' | 'en' | 'en-US' | 'de' | 'uk';

export function categoryName(c: Category, lang: Lang): string {
  const pl: Record<Category, string> = {
    Moneta: 'Moneta', Guzik: 'Guzik', Militaria: 'Militaria', Biżuteria: 'Biżuteria', Inne: 'Inne',
  };
  const en: Record<Category, string> = {
    Moneta: 'Coin', Guzik: 'Button', Militaria: 'Militaria', Biżuteria: 'Jewelry', Inne: 'Other',
  };
  const de: Record<Category, string> = {
    Moneta: 'Münze', Guzik: 'Knopf', Militaria: 'Militaria', Biżuteria: 'Schmuck', Inne: 'Sonstiges',
  };
  const uk: Record<Category, string> = {
    Moneta: 'Монета', Guzik: 'Ґудзик', Militaria: 'Мілітарія', Biżuteria: 'Прикраси', Inne: 'Інше',
  };
  const d = lang === 'pl' ? pl : lang === 'de' ? de : lang === 'uk' ? uk : en;
  return d[c];
}

export function terrainName(tr: Terrain, lang: Lang): string {
  const pl: Record<Terrain, string> = { Pole: 'Pole', Las: 'Las', Łąka: 'Łąka' };
  const en: Record<Terrain, string> = { Pole: 'Field', Las: 'Forest', Łąka: 'Meadow' };
  const de: Record<Terrain, string> = { Pole: 'Acker', Las: 'Wald', Łąka: 'Wiese' };
  const uk: Record<Terrain, string> = { Pole: 'Поле', Las: 'Ліс', Łąka: 'Лука' };
  const d = lang === 'pl' ? pl : lang === 'de' ? de : lang === 'uk' ? uk : en;
  return d[tr];
}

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
  gearId?: string;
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

/** VDI → metal / militaria hint key (1–5) for i18n. */
export function metalKeyFromVdi(vdi: number): 1 | 2 | 3 | 4 | 5 {
  if (vdi <= 15) return 1;
  if (vdi <= 35) return 2;
  if (vdi <= 60) return 3;
  if (vdi <= 85) return 4;
  return 5;
}

export function metalColorFromVdi(vdi: number): string {
  return ['#9ca3af', '#EED88A', '#cd8f52', '#e3b06e', '#7cc4f0'][metalKeyFromVdi(vdi) - 1];
}

const METAL_EN: string[][] = [
    ['Iron / Steel / Militaria', 'e.g. helmet, bayonet, knife, weapon parts, shrapnel'],
    ['Foil / Thin silver / Gold / Small badges', 'e.g. small badges, thin silver, small gold'],
    ['Bronze / Brass / Lead / Slugs and military buttons', 'e.g. cartridge cases, military buttons, lead seals'],
    ['Copper / Silver / Coins / Buckles', 'e.g. coins, buckles, copper and silver items'],
    ['Large silver / Thick copper / Large non-ferrous items', 'e.g. large silver, thick copper, large non-ferrous items'],
];

const METAL_LABELS: Record<Lang, string[][]> = {
  pl: [
    ['Żelazo / Stal / Militaria', 'np. hełm, bagnet, nóż, elementy broni, odłamki'],
    ['Folia / Cienkie srebro / Złoto / Małe odznaki', 'np. małe odznaki, cienkie srebra, drobne złoto'],
    ['Brąz / Mosiądz / Ołów / Łuski i guziki wojskowe', 'np. łuski, guziki wojskowe, plomby ołowiane'],
    ['Miedź / Srebro / Monety / Klamry', 'np. monety, klamry, przedmioty miedziane i srebrne'],
    ['Duże srebro / Gruba miedź / Duże przedmioty kolorowe', 'np. duże srebra, gruba miedź, duże przedmioty kolorowe'],
  ],
  en: METAL_EN,
  'en-US': METAL_EN,
  de: [
    ['Eisen / Stahl / Militaria', 'z. B. Helm, Bajonett, Messer, Waffenteile, Splitter'],
    ['Folie / Dünnes Silber / Gold / kleine Abzeichen', 'z. B. kleine Abzeichen, dünnes Silber, kleines Gold'],
    ['Bronze / Messing / Blei / Hülsen und Militärknöpfe', 'z. B. Hülsen, Militärknöpfe, Bleiplomben'],
    ['Kupfer / Silber / Münzen / Schnallen', 'z. B. Münzen, Schnallen, Kupfer- und Silbergegenstände'],
    ['Großes Silber / dickes Kupfer / große Nichteisen-Teile', 'z. B. große Silbergegenstände, dickes Kupfer, große Nichteisen-Teile'],
  ],
  uk: [
    ['Залізо / Сталь / Мілітарія', 'напр. шолом, багнет, ніж, частини зброї, уламки'],
    ['Фольга / Тонке срібло / Золото / малі значки', 'напр. малі значки, тонке срібло, дрібне золото'],
    ['Бронза / Латунь / Свинець / гільзи й військові ґудзики', 'напр. гільзи, військові ґудзики, свинцеві пломби'],
    ['Мідь / Срібло / Монети / пряжки', 'напр. монети, пряжки, мідні та срібні предмети'],
    ['Велике срібло / товста мідь / великі кольорові предмети', 'напр. велике срібло, товста мідь, великі кольорові предмети'],
  ],
};

/** VDI → translated metal hint + example list. */
export function metalFromVdi(vdi: number, lang: Lang = 'pl'): MetalHint {
  const key = metalKeyFromVdi(vdi);
  return { label: METAL_LABELS[lang][key - 1][0], color: metalColorFromVdi(vdi) };
}

export function metalExamples(vdi: number, lang: Lang = 'pl'): string {
  return METAL_LABELS[lang][metalKeyFromVdi(vdi) - 1][1];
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

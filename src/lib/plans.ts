import type { FindItem } from '@/types';
import type { Lang } from './i18n';

export type PlanId = 'free' | 'start' | 'pro1' | 'pro' | 'proplus';

export type Feature =
  | 'video'
  | 'postcard'
  | 'gpsTrack'
  | 'cadastral'
  | 'zoneAlerts'
  | 'oldMaps'
  | 'tools'
  | 'terrainView'
  | 'offline';

export interface Money {
  pln: string;
  eur: string;
  gbp: string;
  usd: string;
  uah: string;
}

export interface PlanDef {
  id: PlanId;
  nameKey: string;
  price: Money;
  periodKey: string;
  descKey: string;
  photoLimit: number | null; // null = unlimited
  periodMonths: number | null;
  badgeKey?: string;
  accent?: boolean;
}

export const PLANS: PlanDef[] = [
  {
    id: 'start',
    nameKey: 'plan.start.name',
    price: { pln: '29,99 zł', eur: '6,99 €', gbp: '5,99 £', usd: '7,99 $', uah: '349 ₴' },
    periodKey: 'plan.start.period',
    descKey: 'plan.start.desc',
    photoLimit: 30,
    periodMonths: 1,
  },
  {
    id: 'pro1',
    nameKey: 'plan.pro1.name',
    price: { pln: '24,99 zł', eur: '6,99 €', gbp: '5,99 £', usd: '7,99 $', uah: '299 ₴' },
    periodKey: 'plan.pro1.period',
    descKey: 'plan.pro1.desc',
    photoLimit: 30,
    periodMonths: 1,
  },
  {
    id: 'pro',
    nameKey: 'plan.pro.name',
    price: { pln: '59,99 zł', eur: '15,99 €', gbp: '13,99 £', usd: '16,99 $', uah: '699 ₴' },
    periodKey: 'plan.pro.period',
    descKey: 'plan.pro.desc',
    photoLimit: 90,
    periodMonths: 3,
    badgeKey: 'price.popular',
    accent: true,
  },
  {
    id: 'proplus',
    nameKey: 'plan.proplus.name',
    price: { pln: '89,99 zł', eur: '22,99 €', gbp: '19,99 £', usd: '23,99 $', uah: '999 ₴' },
    periodKey: 'plan.proplus.period',
    descKey: 'plan.proplus.desc',
    photoLimit: 200,
    periodMonths: 6,
    badgeKey: 'price.bestPrice',
  },
];

const PLAN_FEATURES: Record<Exclude<PlanId, 'free'>, Feature[]> = {
  start: ['offline'],
  pro1: ['offline', 'video', 'postcard', 'gpsTrack', 'cadastral', 'zoneAlerts', 'terrainView'],
  pro: ['offline', 'video', 'postcard', 'gpsTrack', 'cadastral', 'zoneAlerts', 'terrainView'],
  proplus: [
    'offline',
    'video',
    'postcard',
    'gpsTrack',
    'cadastral',
    'zoneAlerts',
    'terrainView',
    'oldMaps',
    'tools',
  ],
};

export function planHasFeature(plan: PlanId, feature: Feature): boolean {
  if (plan === 'free') return false;
  return PLAN_FEATURES[plan].includes(feature);
}

export function planRank(plan: PlanId): number {
  return { free: 0, start: 1, pro1: 2, pro: 2, proplus: 3 }[plan];
}

export function planAllows(plan: PlanId, min: Exclude<PlanId, 'free'>): boolean {
  return planRank(plan) >= planRank(min);
}

export function getPlanDef(plan: PlanId): PlanDef | null {
  return PLANS.find((p) => p.id === plan) ?? null;
}

/** Price in the currency bound to the app language. */
export function priceFor(plan: PlanId, lang: Lang): string {
  const def = getPlanDef(plan);
  if (!def) return '';
  switch (lang) {
    case 'de':
      return def.price.eur;
    case 'en':
      return def.price.gbp;
    case 'en-US':
      return def.price.usd;
    case 'uk':
      return def.price.uah;
    default:
      return def.price.pln;
  }
}

const PLAN_KEY = 'detektorlog.plan';
const PLAN_STARTED_KEY = 'detektorlog.planStarted';
const PLAN_RENEWS_KEY = 'detektorlog.planRenewals';
const TRIAL_KEY = 'detektorlog.trialStart';

export const TRIAL_DAYS = 3;

/** Trial expiry = start + 3 days, or null when no trial is active. */
export function trialExpiry(): Date | null {
  try {
    const v = localStorage.getItem(TRIAL_KEY);
    if (!v) return null;
    const d = new Date(v);
    d.setDate(d.getDate() + TRIAL_DAYS);
    return d;
  } catch {
    return null;
  }
}

/** Activates the 3-day PRO+ trial (idempotent — only sets it once). */
export function startTrial(): boolean {
  try {
    if (localStorage.getItem(TRIAL_KEY)) return false;
    localStorage.setItem(TRIAL_KEY, new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

/** True while the trial is running; expired trials are cleared. */
export function trialActive(): boolean {
  const expiry = trialExpiry();
  if (!expiry) return false;
  if (expiry.getTime() <= Date.now()) {
    try {
      localStorage.removeItem(TRIAL_KEY);
    } catch {
      // ignore
    }
    return false;
  }
  return true;
}

export function loadStoredPlan(): PlanId {
  try {
    if (localStorage.getItem('detektorlog.pro') === '1') {
      // migration from the old boolean PRO flag
      localStorage.removeItem('detektorlog.pro');
      localStorage.setItem(PLAN_KEY, 'start');
      return 'start';
    }
    if (trialActive()) return 'proplus';
    const v = localStorage.getItem(PLAN_KEY);
    if (v === 'start' || v === 'pro1' || v === 'pro' || v === 'proplus') return v;
    return 'free';
  } catch {
    return 'free';
  }
}

export function storePlan(plan: PlanId): void {
  try {
    if (plan === 'free') {
      localStorage.removeItem(PLAN_KEY);
      localStorage.removeItem(PLAN_STARTED_KEY);
      localStorage.removeItem(PLAN_RENEWS_KEY);
    } else {
      localStorage.setItem(PLAN_KEY, plan);
      localStorage.setItem(PLAN_STARTED_KEY, new Date().toISOString());
    }
  } catch {
    // storage unavailable
  }
}

export function loadPlanStarted(): string | null {
  try {
    return localStorage.getItem(PLAN_STARTED_KEY);
  } catch {
    return null;
  }
}

/** Expiry (= auto-renewal) date of the current subscription period. */
export function planExpiry(plan: PlanId): Date | null {
  const def = getPlanDef(plan);
  const started = loadPlanStarted();
  if (!def || def.periodMonths == null || !started) return null;
  const d = new Date(started);
  d.setMonth(d.getMonth() + def.periodMonths);
  return d;
}

/** Simulated auto-renewal: starts a new billing period keeping the plan. */
export function renewPlan(plan: PlanId): void {
  try {
    localStorage.setItem(PLAN_STARTED_KEY, new Date().toISOString());
    const n = Number(localStorage.getItem(PLAN_RENEWS_KEY) ?? '0');
    localStorage.setItem(PLAN_RENEWS_KEY, String(n + 1));
  } catch {
    // ignore
  } finally {
    void plan;
  }
}

export function renewalCount(): number {
  try {
    return Number(localStorage.getItem(PLAN_RENEWS_KEY) ?? '0');
  } catch {
    return 0;
  }
}

/** Photos (finds with a photo) saved since the current plan period started. */
export function photosUsedInPeriod(finds: FindItem[], periodStart: string | null): number {
  if (!periodStart) return finds.filter((f) => f.photoId).length;
  const start = new Date(periodStart).getTime();
  return finds.filter((f) => f.photoId && new Date(f.createdAt).getTime() >= start).length;
}

export function photoQuota(plan: PlanId, finds: FindItem[]): { used: number; limit: number | null } {
  const def = getPlanDef(plan);
  if (!def || def.photoLimit == null)
    return { used: finds.filter((f) => f.photoId).length, limit: null };
  return {
    used: photosUsedInPeriod(finds, loadPlanStarted()),
    limit: def.photoLimit,
  };
}

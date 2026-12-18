import { createContext } from 'react';
import type { Feature, PlanId } from './plans';

export interface LicenseState {
  plan: PlanId;
  pricingOpen: boolean;
  openPricing: (reason?: string) => void;
  closePricing: () => void;
  unlockPlan: (plan: PlanId) => void;
  resetPlan: () => void;
  /** Simulated auto-renewal: starts a new billing period keeping the plan. */
  renew: (plan: PlanId) => void;
  /** Nudges contexts that read localStorage-backed plan metadata (timer, quota). */
  bump: number;
  lockReason: string | null;
  hasFeature: (feature: Feature) => boolean;
}

export const LicenseContext = createContext<LicenseState | null>(null);

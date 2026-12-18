import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  loadStoredPlan,
  storePlan,
  planHasFeature,
  renewPlan,
  type PlanId,
  type Feature,
} from './plans';
import { LicenseContext } from './licenseContext';

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [plan, setPlanState] = useState<PlanId>(loadStoredPlan);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    storePlan(plan);
    setBump((n) => n + 1);
  }, [plan]);

  const openPricing = useCallback((reason?: string) => {
    setLockReason(reason ?? null);
    setPricingOpen(true);
  }, []);

  const closePricing = useCallback(() => setPricingOpen(false), []);

  const unlockPlan = useCallback((next: PlanId) => setPlanState(next), []);
  const resetPlan = useCallback(() => setPlanState('free'), []);

  const renew = useCallback((current: PlanId) => {
    renewPlan(current);
    setBump((n) => n + 1);
  }, []);

  const hasFeature = useCallback((feature: Feature) => planHasFeature(plan, feature), [plan]);

  const value = useMemo(
    () => ({
      plan,
      pricingOpen,
      openPricing,
      closePricing,
      unlockPlan,
      resetPlan,
      renew,
      lockReason,
      hasFeature,
      bump,
    }),
    [
      plan,
      pricingOpen,
      openPricing,
      closePricing,
      unlockPlan,
      resetPlan,
      renew,
      lockReason,
      hasFeature,
      bump,
    ]
  );

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}

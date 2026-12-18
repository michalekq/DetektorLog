import { useEffect, useState } from 'react';
import { Check, Gift, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useLicense } from '@/lib/useLicense';
import { useSettings } from '@/lib/i18n';
import {
  PLANS,
  TRIAL_DAYS,
  priceFor,
  startTrial,
  trialExpiry,
  type PlanId,
} from '@/lib/plans';
import { PaymentScreen } from '@/components/PaymentScreen';
import { PlanTimer } from '@/components/TopBar';

function TrialCard() {
  const { t, lang } = useSettings();
  const { unlockPlan } = useLicense();
  const [cardOpen, setCardOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msLeft, setMsLeft] = useState<number | null>(() => {
    const exp = trialExpiry();
    return exp ? Math.max(0, exp.getTime() - Date.now()) : null;
  });

  useEffect(() => {
    if (msLeft == null) return;
    const id = window.setInterval(() => {
      const exp = trialExpiry();
      setMsLeft(exp ? Math.max(0, exp.getTime() - Date.now()) : null);
    }, 1000);
    return () => window.clearInterval(id);
  }, [msLeft == null]);

  const activate = () => {
    setBusy(true);
    startTrial();
    window.setTimeout(() => {
      setBusy(false);
      setCardOpen(false);
      unlockPlan('proplus');
    }, 900);
  };

  const d = msLeft != null ? Math.floor(msLeft / 86400000) : 0;
  const h = msLeft != null ? Math.floor((msLeft % 86400000) / 3600000) : 0;
  const m = msLeft != null ? Math.floor((msLeft % 3600000) / 60000) : 0;

  if (cardOpen) {
    return (
      <div className="mb-4 rounded-xl border border-gold-500/60 bg-gold-500/10 p-3">
        <p className="text-xs font-bold text-gold-300">{t('trial.cardTitle')}</p>
        <div className="mt-2 space-y-2">
          <input
            inputMode="numeric"
            placeholder="4242 4242 4242 4242"
            className="w-full rounded-lg border border-ink-600 bg-ink-800 px-3 py-2.5 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500"
          />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="12/29" className="rounded-lg border border-ink-600 bg-ink-800 px-3 py-2.5 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500" />
            <input placeholder="123" className="rounded-lg border border-ink-600 bg-ink-800 px-3 py-2.5 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500" />
          </div>
        </div>
        <button
          type="button"
          onClick={activate}
          disabled={busy}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
          {t('trial.startBtn')}
        </button>
        <p className="mt-2 text-[11px] leading-snug text-neutral-300">{t('trial.afterNote')}</p>
        <button
          type="button"
          onClick={() => setCardOpen(false)}
          className="mt-1.5 text-[11px] font-bold text-neutral-400 underline"
        >
          {t('col.close')}
        </button>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-xl border border-gold-500/60 bg-gold-500/10 p-3">
      <p className="flex items-center gap-1.5 text-sm font-extrabold text-gold-300">
        <Gift className="h-4 w-4" /> {t('trial.title')} {priceFor('proplus', lang)}
      </p>
      <p className="mt-1 text-[11px] leading-snug text-neutral-300">{t('trial.afterNote')}</p>
      <button
        type="button"
        onClick={() => setCardOpen(true)}
        className="mt-2 w-full rounded-lg bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950 transition active:scale-[0.98]"
      >
        {t('trial.startBtn').replace('{days}', String(TRIAL_DAYS))}
      </button>
      {msLeft != null && (
        <p className="mt-1.5 text-center font-mono text-xs font-bold text-gold-300">
          {d}d {h}h {m}min
        </p>
      )}
    </div>
  );
}

export function PricingSheet() {
  const { pricingOpen, closePricing, unlockPlan, resetPlan, renew, lockReason, plan, hasFeature } =
    useLicense();
  const { t, lang } = useSettings();
  const [payPack, setPayPack] = useState<PlanId | null>(null);
  if (!pricingOpen) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center" role="dialog" aria-modal>
      <button
        type="button"
        aria-label={t('col.close')}
        onClick={closePricing}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
      />
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t-2 border-gold-500/60 bg-ink-900 p-5 pb-8 shadow-2xl animate-fade-up">
        <div className="sticky -top-5 -mx-5 z-10 flex items-center justify-between bg-ink-900 px-5 pb-3 pt-5">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-neutral-50">
            <Sparkles className="h-5 w-5 text-gold-400" />
            <span className="gold-text">{t('price.title')}</span>
          </h2>
          <button
            type="button"
            onClick={closePricing}
            aria-label={t('col.close')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-700 text-neutral-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lockReason && (
          <p className="mb-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-300">
            {lockReason}
          </p>
        )}

        {plan !== 'free' && (
          <div className="mb-4 rounded-xl border border-moss-600/50 bg-moss-600/10 p-3">
            <p className="text-xs font-semibold text-moss-500">
              {t('price.active')}: {t(`plan.${plan}.name`)} ({t(`plan.${plan}.period`)})
            </p>
          </div>
        )}

        {plan !== 'free' && (
          <div className="mb-4">
            <PlanTimer />
          </div>
        )}

        {/* Test panel for switching plans */}
        <div className="mb-4 rounded-xl border border-ink-600 bg-ink-800 p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-neutral-300">
            {t('price.testPanelTitle')}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">{t('price.testPanelDesc')}</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {(['free', 'start', 'pro', 'proplus'] as PlanId[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => (p === 'free' ? resetPlan() : unlockPlan(p))}
                className={`rounded-lg px-1 py-2 text-[11px] font-extrabold ${
                  plan === p
                    ? 'bg-gold-500 text-ink-950'
                    : 'border border-ink-600 bg-ink-700 text-neutral-200'
                }`}
              >
                {p === 'free' ? t('plan.free') : t(`plan.${p}.name`)}
              </button>
            ))}
          </div>
          {plan !== 'free' && (
            <button
              type="button"
              onClick={() => renew(plan)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gold-600/50 bg-ink-700 py-2 text-[11px] font-extrabold text-gold-300 transition active:scale-95"
            >
              <RefreshCw className="h-3 w-3" /> {t('plan.renewNow')}
            </button>
          )}
        </div>

        {plan === 'free' && <TrialCard />}

        <div className="space-y-3">
          {PLANS.map((p) => (
            <div
              key={p.id}
              className={`relative rounded-2xl border px-4 py-4 ${
                p.accent
                  ? 'border-gold-500 bg-gradient-to-r from-gold-500/15 via-gold-500/5 to-transparent'
                  : 'border-ink-600 bg-ink-800'
              }`}
            >
              {p.badgeKey && (
                <span
                  className={`absolute -top-2.5 right-3 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                    p.accent ? 'bg-gold-500 text-ink-950' : 'bg-ink-600 text-neutral-200'
                  }`}
                >
                  {t(p.badgeKey)}
                </span>
              )}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-extrabold text-neutral-50">{t(p.nameKey)}</p>
                  <p className="text-xs font-semibold text-neutral-400">{t(p.periodKey)}</p>
                </div>
                <span
                  className={`shrink-0 font-mono text-lg font-extrabold ${
                    p.accent ? 'gold-text' : 'text-neutral-100'
                  }`}
                >
                  {priceFor(p.id, lang)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300">{t(p.descKey)}</p>
              <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
                {t('plan.subscriptionNote')}
              </p>
              <button
                type="button"
                onClick={() => setPayPack(p.id)}
                className="mt-3 w-full rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950 transition active:scale-[0.98]"
              >
                {t('plan.subscribeBtn')}
              </button>
            </div>
          ))}
        </div>

        {/* Feature comparison */}
        <ul className="mt-4 space-y-1.5 rounded-xl border border-ink-600 bg-ink-800/60 p-3">
          {(
            [
              ['price.photoLimitLabel', '30 / 90 / 200'],
              ['price.mapGps', '✓ / ✓ / ✓'],
              ['price.compassCar', '✓ / ✓ / ✓'],
              ['price.offlineDl', '✓ / ✓ / ✓'],
              ['price.collection', '✓ / ✓ / ✓'],
              ['add.voice', '✓ / ✓ / ✓'],
              ['price.backup', '✓ / ✓ / ✓'],
              ['price.stats', '✓ / ✓ / ✓'],
              ['add.video', '— / ✓ / ✓'],
              ['col.postcard', '— / ✓ / ✓'],
              ['map.track', '— / ✓ / ✓'],
              ['map.cadastral', '— / ✓ / ✓'],
              ['map.zones', '— / ✓ / ✓'],
              ['map.historical', '— / — / ✓'],
              ['map.lidar', '— / — / ✓'],
              ['tools.title', '— / — / ✓'],
            ] as const
          ).map(([labelKey, avail]) => (
            <li key={labelKey} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="min-w-0 truncate text-neutral-300">{t(labelKey)}</span>
              <span className={`shrink-0 font-mono font-bold ${avail.includes('✓') ? 'text-moss-500' : 'text-gold-400'}`}>
                {avail}
              </span>
            </li>
          ))}
        </ul>

        {hasFeature('tools') && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-moss-500">
            <Check className="h-4 w-4" /> {t('tools.proplusOnly')}
          </p>
        )}

        <p className="mt-3 text-center text-[11px] leading-relaxed text-neutral-500">
          {t('price.testNote')}
        </p>
      </div>

      {payPack && (
        <PaymentScreen
          packName={t(`plan.${payPack}.name`)}
          onCancel={() => setPayPack(null)}
          onDone={() => {
            unlockPlan(payPack);
            setPayPack(null);
            closePricing();
          }}
        />
      )}
    </div>
  );
}

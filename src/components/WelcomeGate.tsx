import { useState } from 'react';
import { Check, FileText, Lock, MapPinned, ScrollText, ShieldCheck, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { AccountModal } from '@/components/AccountModal';
import { useSettings, type Lang } from '@/lib/i18n';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'pl', label: 'PL' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
  { code: 'uk', label: 'UA' },
];

const LAUNCH_KEY = 'detektorlog.launched';

export function hasLaunched(): boolean {
  try {
    return localStorage.getItem(LAUNCH_KEY) === '1';
  } catch {
    return false;
  }
}

function markLaunched(): void {
  try {
    localStorage.setItem(LAUNCH_KEY, '1');
  } catch {
    // storage unavailable
  }
}

export function Logo({ size = 88 }: { size?: number }) {
  return (
    <div
      className="relative mx-auto rounded-full border-2 border-gold-400 p-1.5 animate-pulse-dot"
      style={{ width: size, height: size, boxShadow: '0 0 42px rgba(212, 175, 55, 0.35)' }}
    >
      <img
        src="/obraz_2026-12-18_145542478.png"
        alt="DetektorLog"
        className="h-full w-full rounded-full object-cover"
      />
    </div>
  );
}

export function WelcomeGate({ onAccepted }: { onAccepted: () => void }) {
  const { t, lang, setLang } = useSettings();
  const [accepted, setAccepted] = useState(false);
  const [openDoc, setOpenDoc] = useState<'terms' | 'privacy' | 'search' | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const docs: { id: 'terms' | 'privacy' | 'search'; label: string; body: string; icon: ReactNode }[] = [
    { id: 'terms', label: t('legal.terms'), body: t('legal.bodyTerms'), icon: <FileText className="h-4 w-4 shrink-0 text-gold-400" /> },
    { id: 'privacy', label: t('legal.privacy'), body: t('legal.bodyPrivacy'), icon: <Lock className="h-4 w-4 shrink-0 text-gold-400" /> },
    { id: 'search', label: t('legal.search'), body: t('legal.bodySearch'), icon: <ScrollText className="h-4 w-4 shrink-0 text-gold-400" /> },
  ];

  const start = () => {
    if (!accepted) return;
    markLaunched();
    onAccepted();
  };

  return (
    <div className="fixed inset-0 z-[2400] overflow-y-auto bg-ink-950" role="dialog" aria-modal>
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% -10%, rgba(212,175,55,0.2) 0%, transparent 58%)' }}
      />
      <div className="relative mx-auto flex min-h-full max-w-md flex-col px-5 pb-8 pt-4">
        <div className="flex items-center justify-between gap-3 border-b border-ink-700/60 pb-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">DetektorLog</span>
          <div className="flex items-center gap-1 rounded-xl border border-ink-600 bg-ink-800/80 p-1">
            {LANGS.map(({ code, label }) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition active:scale-95 ${
                  lang === code ? 'bg-gold-500 text-ink-950' : 'text-neutral-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-7 animate-fade-up">
          <Logo size={112} />
          <h1 className="mt-5 text-center text-3xl font-black tracking-tight text-neutral-50">
            Detektor<span className="gold-text">Log</span>
          </h1>
          <p className="mt-1 text-center text-xs font-semibold uppercase tracking-[0.22em] text-gold-400">
            {t('postcard.subtitle')}
          </p>
        </div>

        <section className="mt-7 rounded-2xl border border-gold-600/40 bg-ink-800/75 p-4 animate-fade-up">
          <h2 className="text-base font-extrabold text-neutral-50">{t('welcome.aboutTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-300">{t('welcome.aboutText')}</p>
        </section>

        <section className="mt-3 rounded-2xl border border-ink-600/70 bg-ink-800/60 p-4 animate-fade-up">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
            <MapPinned className="h-4 w-4" /> {t('welcome.guideTitle')}
          </h2>
          <div className="mt-3 grid gap-3">
            {(['s1', 's2', 's3', 's4'] as const).map((step) => (
              <div key={step} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-500/15 text-xs font-black text-gold-300">
                  {step.slice(1)}
                </span>
                <div>
                  <p className="text-sm font-bold text-neutral-100">{t(`guide.${step}t`)}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">{t(`guide.${step}b`)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-3 space-y-2 animate-fade-up">
          {docs.map(({ id, label, body, icon }) => (
            <div key={id} className="rounded-xl border border-ink-600 bg-ink-800">
              <button
                type="button"
                onClick={() => setOpenDoc(openDoc === id ? null : id)}
                className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left"
              >
                {icon}
                <span className="flex-1 text-sm font-bold text-neutral-100">{label}</span>
                <span className="text-[11px] font-bold uppercase text-gold-400">
                  {openDoc === id ? '▾' : t('legal.show')}
                </span>
              </button>
              {openDoc === id && (
                <p className="border-t border-ink-600 px-3.5 py-3 text-xs leading-relaxed text-neutral-300">{body}</p>
              )}
            </div>
          ))}
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-ink-600 bg-ink-800/80 p-3.5 animate-fade-up">
          <button
            type="button"
            role="checkbox"
            aria-checked={accepted}
            onClick={() => setAccepted((value) => !value)}
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
              accepted ? 'border-gold-500 bg-gold-500 text-ink-950' : 'border-ink-600 bg-ink-900'
            }`}
          >
            {accepted && <Check className="h-4 w-4" strokeWidth={3} />}
          </button>
          <span className="text-xs font-semibold leading-relaxed text-neutral-200">{t('welcome.accept')}</span>
        </label>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-800 py-3 text-sm font-bold text-neutral-100 transition active:scale-[0.98]"
          >
            <UserRound className="h-4 w-4 text-gold-400" /> {t('welcome.login')}
          </button>
          <button
            type="button"
            onClick={start}
            disabled={!accepted}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-4 text-base font-extrabold transition active:scale-[0.98] ${
              accepted
                ? 'bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-ink-950 shadow-lg shadow-gold-500/25'
                : 'cursor-not-allowed bg-ink-800 text-neutral-500'
            }`}
          >
            <ShieldCheck className="h-5 w-5" /> {t('welcome.start')}
          </button>
          {!accepted && <p className="text-center text-[11px] text-neutral-500">{t('legal.mustAccept')}</p>}
        </div>
      </div>
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
    </div>
  );
}

export function SplashGate({ onStart }: { onStart: () => void }) {
  const { t } = useSettings();
  return (
    <div className="fixed inset-0 z-[2400] flex items-center justify-center bg-ink-950" role="dialog" aria-modal>
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(212,175,55,0.16) 0%, transparent 55%)' }}
      />
      <div className="relative flex flex-col items-center px-6 animate-fade-up">
        <Logo size={116} />
        <h1 className="mt-6 text-3xl font-black tracking-tight text-neutral-50">
          Detektor<span className="gold-text">Log</span>
        </h1>
        <p className="mt-2 text-center text-sm font-semibold text-gold-300">{t('welcome.back')}</p>
      </div>
      <button
        type="button"
        onClick={onStart}
        className="absolute inset-x-6 bottom-10 mx-auto max-w-md rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-4 text-base font-extrabold text-ink-950 shadow-lg shadow-gold-500/25 transition active:scale-[0.98]"
      >
        {t('welcome.start')}
      </button>
    </div>
  );
}

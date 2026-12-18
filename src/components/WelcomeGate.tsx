import { useState } from 'react';
import { Check, FileText, Lock, ScrollText } from 'lucide-react';
import { useSettings, type Lang } from '@/lib/i18n';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'pl', label: 'Polski' },
  { code: 'en', label: 'English' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'de', label: 'Deutsch' },
  { code: 'uk', label: 'Українська' },
];

const LAUNCH_KEY = 'detektorlog.launched';

function hasLaunched(): boolean {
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

export function Logo({ size = 72 }: { size?: number }) {
  return (
    <div
      className="relative mx-auto flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(135deg, #EED88A 0%, #D4AF37 50%, #B08D26 100%)',
        boxShadow: '0 0 40px rgba(212, 175, 55, 0.35)',
      }}
    >
      <span
        className="font-black text-ink-950"
        style={{ fontSize: size * 0.42, lineHeight: 1 }}
      >
        D
      </span>
    </div>
  );
}

/** First launch: logo, language picker, legal docs + acceptance, start button. */
export function WelcomeGate({ onAccepted }: { onAccepted: () => void }) {
  const { t, lang, setLang } = useSettings();
  const [accepted, setAccepted] = useState(false);
  const [openDoc, setOpenDoc] = useState<'terms' | 'privacy' | 'search' | null>(null);

  const start = () => {
    markLaunched();
    onAccepted();
  };

  const docs: { id: 'terms' | 'privacy' | 'search'; label: string; body: string; icon: React.ReactNode }[] = [
    { id: 'terms', label: t('legal.terms'), body: t('legal.bodyTerms'), icon: <FileText className="h-4 w-4 shrink-0 text-gold-400" /> },
    { id: 'privacy', label: t('legal.privacy'), body: t('legal.bodyPrivacy'), icon: <Lock className="h-4 w-4 shrink-0 text-gold-400" /> },
    { id: 'search', label: t('legal.search'), body: t('legal.bodySearch'), icon: <ScrollText className="h-4 w-4 shrink-0 text-gold-400" /> },
  ];

  return (
    <div className="fixed inset-0 z-[2400] overflow-y-auto bg-ink-950" role="dialog" aria-modal>
      <div
        className="pointer-events-none absolute inset-0 animate-fade-up"
        style={{
          background:
            'radial-gradient(ellipse at 50% -10%, rgba(212,175,55,0.18) 0%, transparent 55%)',
        }}
      />
      <div className="relative mx-auto flex min-h-full max-w-md flex-col px-5 py-8">
        <div className="animate-fade-up">
          <Logo />
          <h1 className="mt-4 text-center text-3xl font-black tracking-tight text-neutral-50">
            Detektor<span className="gold-text">Log</span>
          </h1>
          <p className="mt-1 text-center text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
            {t('postcard.subtitle')}
          </p>
        </div>

        {/* Language picker */}
        <div className="mt-6 animate-fade-up">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-400">
            {t('welcome.language')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {LANGS.map(({ code, label }) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-xl border py-2.5 text-sm font-bold transition active:scale-95 ${
                  lang === code
                    ? 'border-gold-500 bg-gold-500/15 text-gold-300'
                    : 'border-ink-600 bg-ink-800 text-neutral-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Legal documents */}
        <div className="mt-5 animate-fade-up space-y-2">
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
                <p className="border-t border-ink-600 px-3.5 py-3 text-xs leading-relaxed text-neutral-300">
                  {body}
                </p>
              )}
            </div>
          ))}
        </div>

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-ink-600 bg-ink-800/70 p-3.5 animate-fade-up">
          <button
            type="button"
            role="checkbox"
            aria-checked={accepted}
            onClick={() => setAccepted((v) => !v)}
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
              accepted ? 'border-gold-500 bg-gold-500 text-ink-950' : 'border-ink-600 bg-ink-900'
            }`}
          >
            {accepted && <Check className="h-4 w-4" strokeWidth={3} />}
          </button>
          <span className="text-xs font-semibold leading-relaxed text-neutral-200">
            {t('welcome.accept')}
          </span>
        </label>

        <div className="mt-auto pt-6">
          <button
            type="button"
            onClick={() => setAccepted(false)}
            className="mb-2 w-full rounded-xl py-2.5 text-xs font-bold text-neutral-400"
          >
            {t('settings.open')}
          </button>
          <button
            type="button"
            onClick={start}
            disabled={!accepted}
            className={`w-full rounded-xl py-4 text-base font-extrabold transition active:scale-[0.98] ${
              accepted
                ? 'bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-ink-950 shadow-lg shadow-gold-500/25'
                : 'cursor-not-allowed bg-ink-800 text-neutral-500'
            }`}
          >
            {t('welcome.start')}
          </button>
          {!accepted && (
            <p className="mt-2 text-center text-[11px] text-neutral-500">{t('legal.mustAccept')}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Every later launch: quick splash with logo and a single start button. */
export function SplashGate({ onStart }: { onStart: () => void }) {
  const { t } = useSettings();
  return (
    <div className="fixed inset-0 z-[2400] flex items-center justify-center bg-ink-950" role="dialog" aria-modal>
      <div
        className="pointer-events-none absolute inset-0 animate-fade-up"
        style={{
          background:
            'radial-gradient(ellipse at 50% 30%, rgba(212,175,55,0.16) 0%, transparent 55%)',
        }}
      />
      <div className="relative flex flex-col items-center px-6 animate-fade-up">
        <div className="animate-pulse-dot">
          <Logo size={96} />
        </div>
        <h1 className="mt-6 text-3xl font-black tracking-tight text-neutral-50">
          Detektor<span className="gold-text">Log</span>
        </h1>
        <p className="mt-2 text-center text-sm font-semibold text-gold-300">
          {t('welcome.back')}
        </p>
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

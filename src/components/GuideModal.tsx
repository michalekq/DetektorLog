import { useState } from 'react';
import { ChevronLeft, ChevronRight, GraduationCap, Lock, MapPin, Mic, X } from 'lucide-react';
import { useSettings } from '@/lib/i18n';

const SLIDES = 4;

/** 4-slide onboarding/guide: GPS privacy, offline maps, car compass, dictation. */
export function GuideModal({ onClose }: { onClose: () => void }) {
  const { t } = useSettings();
  const [step, setStep] = useState(0);

  const icons = [
    <Lock key="1" className="h-10 w-10 text-gold-400" />,
    <MapPin key="2" className="h-10 w-10 text-gold-400" />,
    <Compass key="3" className="h-10 w-10 text-gold-400" />,
    <Mic key="4" className="h-10 w-10 text-gold-400" />,
  ];
  const titles = [t('guide.s1t'), t('guide.s2t'), t('guide.s3t'), t('guide.s4t')];
  const bodies = [t('guide.s1b'), t('guide.s2b'), t('guide.s3b'), t('guide.s4b')];

  return (
    <div className="fixed inset-0 z-[2300] flex items-center justify-center p-4" role="dialog" aria-modal>
      <button
        type="button"
        aria-label={t('col.close')}
        onClick={onClose}
        className="absolute inset-0 bg-black/85 backdrop-blur-md"
      />
      <div className="relative w-full max-w-sm rounded-2xl border-t-2 border-gold-500/60 bg-ink-900 p-6 text-center shadow-2xl animate-fade-up">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('col.close')}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-neutral-200"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
          {t('guide.step')} {step + 1} / {SLIDES}
        </p>

        <div className="mx-auto mt-5 flex h-20 w-20 items-center justify-center rounded-full border-2 border-gold-500/50 bg-gold-500/10">
          {icons[step]}
        </div>

        <h2 className="mt-4 text-lg font-extrabold text-neutral-50">{titles[step]}</h2>
        <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-neutral-300">{bodies[step]}</p>

        <div className="mt-2 flex justify-center gap-1.5">
          {Array.from({ length: SLIDES }).map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? 'w-6 bg-gold-400' : 'w-1.5 bg-ink-600'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="flex items-center justify-center rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-sm font-bold text-neutral-200"
            >
              <ChevronLeft className="h-4 w-4" /> {t('guide.prev')}
            </button>
          )}
          <button
            type="button"
            onClick={() => (step < SLIDES - 1 ? setStep(step + 1) : onClose())}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950 transition active:scale-[0.98]"
          >
            {step < SLIDES - 1 ? (
              <>
                {t('guide.next')} <ChevronRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <GraduationCap className="h-4 w-4" /> {t('guide.finish')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function Compass(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" stroke="none" />
    </svg>
  );
}

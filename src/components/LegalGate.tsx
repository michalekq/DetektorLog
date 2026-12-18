import { useState } from 'react';
import { FileText, Scale, ScrollText } from 'lucide-react';
import { useSettings } from '@/lib/i18n';

const KEY = 'detektorlog.legalAccepted';

export function legalAccepted(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function acceptLegal(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // storage unavailable
  }
}

interface DocLabels {
  title: string;
  terms: string;
  privacy: string;
  search: string;
  accept: string;
  show: string;
  intro: string;
  bodyTerms: string;
  bodyPrivacy: string;
  bodySearch: string;
  close: string;
}

function Doc({ icon, label, body, close }: { icon: React.ReactNode; label: string; body: string; close: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-ink-600 bg-ink-800">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left"
      >
        {icon}
        <span className="flex-1 text-sm font-bold text-neutral-100">{label}</span>
        <span className="text-[11px] font-bold uppercase text-gold-400">
          {open ? '▾' : close}
        </span>
      </button>
      {open && (
        <p className="border-t border-ink-600 px-3.5 py-3 text-xs leading-relaxed text-neutral-300">
          {body}
        </p>
      )}
    </div>
  );
}

/** First-launch gate: terms, privacy and legal-detecting declaration. */
export function LegalGate({ onAccepted }: { onAccepted: () => void }) {
  const { t } = useSettings();
  const labels: DocLabels = {
    title: t('legal.title'),
    terms: t('legal.terms'),
    privacy: t('legal.privacy'),
    search: t('legal.search'),
    accept: t('legal.accept'),
    show: t('legal.show'),
    intro: t('legal.intro'),
    bodyTerms: t('legal.bodyTerms'),
    bodyPrivacy: t('legal.bodyPrivacy'),
    bodySearch: t('legal.bodySearch'),
    close: t('col.close'),
  };

  const accept = () => {
    acceptLegal();
    onAccepted();
  };

  return (
    <div className="fixed inset-0 z-[2400] flex items-center justify-center p-4" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/85 backdrop-blur-md" />
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border-t-2 border-gold-500/60 bg-ink-900 p-5 shadow-2xl animate-fade-up">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-neutral-50">
          <Scale className="h-5 w-5 text-gold-400" /> {labels.title}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-neutral-400">{labels.intro}</p>

        <div className="mt-4 space-y-2">
          <Doc icon={<FileText className="h-4 w-4 shrink-0 text-gold-400" />} label={labels.terms} body={labels.bodyTerms} close={labels.show} />
          <Doc icon={<LockIcon />} label={labels.privacy} body={labels.bodyPrivacy} close={labels.show} />
          <Doc icon={<ScrollText className="h-4 w-4 shrink-0 text-gold-400" />} label={labels.search} body={labels.bodySearch} close={labels.show} />
        </div>

        <button
          type="button"
          onClick={accept}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3.5 text-sm font-extrabold text-ink-950 transition active:scale-[0.98]"
        >
          {labels.accept}
        </button>
      </div>
    </div>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-gold-400" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Footer section in Settings: read-only documents. */
export function LegalDocsSection() {
  const { t } = useSettings();
  return (
    <div className="space-y-2">
      <Doc icon={<FileText className="h-4 w-4 shrink-0 text-gold-400" />} label={t('legal.terms')} body={t('legal.bodyTerms')} close={t('legal.show')} />
      <Doc icon={<LockIcon />} label={t('legal.privacy')} body={t('legal.bodyPrivacy')} close={t('legal.show')} />
      <Doc icon={<ScrollText className="h-4 w-4 shrink-0 text-gold-400" />} label={t('legal.search')} body={t('legal.bodySearch')} close={t('legal.show')} />
    </div>
  );
}

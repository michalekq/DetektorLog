import { useEffect, useState } from 'react';
import { Loader2, Lock, LogOut, Mail, ShieldCheck, UserRound, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useSettings } from '@/lib/i18n';
import { useLicense } from '@/lib/useLicense';

/** Full-screen account modal: guest mode, e-mail/password, Google. */
export function AccountModal({ onClose }: { onClose: () => void }) {
  const { t } = useSettings();
  const { userId, email, signIn, signUp, signInWithGoogle, signOut } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [mailValue, setMailValue] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId) {
      onClose();
    }
  }, [userId, onClose]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signin') await signIn(mailValue.trim(), pass);
      else await signUp(mailValue.trim(), pass);
      onClose();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      const msg = String((e as Error).message ?? '');
      if (msg.includes('already registered') || code === 'user_already_exists') setError(t('auth.errorExists'));
      else if (msg.includes('Invalid login credentials')) setError(t('auth.errorInvalid'));
      else setError(t('auth.errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError(t('auth.errorGeneric'));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2200] flex items-center justify-center p-4" role="dialog" aria-modal>
      <button
        type="button"
        aria-label={t('col.close')}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
      />
      <div className="relative w-full max-w-sm rounded-2xl border-t-2 border-gold-500/60 bg-ink-900 p-5 shadow-2xl animate-fade-up">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-neutral-50">
            <UserRound className="h-5 w-5 text-gold-400" /> {t('auth.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('col.close')}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-700 text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs leading-snug text-neutral-400">{t('auth.subtitle')}</p>

        {email ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-moss-600/50 bg-ink-800 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                {t('auth.signedInAs')}
              </p>
              <p className="mt-0.5 truncate text-sm font-bold text-neutral-100">{email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void signOut();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3 text-sm font-bold text-neutral-100"
            >
              <LogOut className="h-4 w-4 text-red-400" /> {t('auth.signOut')}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-neutral-300">{t('auth.emailLabel')}</span>
              <input
                type="email"
                value={mailValue}
                onChange={(e) => setMailValue(e.target.value)}
                autoComplete="email"
                className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-2.5 text-sm text-neutral-100 outline-none focus:border-gold-500"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-neutral-300">{t('auth.passwordLabel')}</span>
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-2.5 text-sm text-neutral-100 outline-none focus:border-gold-500"
              />
            </label>
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {mode === 'signin' ? t('auth.signIn') : t('auth.signUp')}
            </button>

            <div className="flex items-center gap-3 py-1">
              <span className="h-px flex-1 bg-ink-600" />
              <span className="text-[11px] font-bold uppercase text-neutral-500">{t('auth.or')}</span>
              <span className="h-px flex-1 bg-ink-600" />
            </div>

            <button
              type="button"
              onClick={google}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-white py-3 text-sm font-extrabold text-neutral-800 transition active:scale-[0.98] disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5h-4v3.1A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.1A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
              </svg>
              {t('auth.google')}
            </button>

            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="w-full text-center text-xs font-bold text-gold-400 underline"
            >
              {mode === 'signin' ? t('auth.noAccount') : t('auth.haveAccount')}
            </button>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300">
            {error}
          </p>
        )}

        <div className="mt-4 space-y-2">
          <p className="flex items-start gap-1.5 rounded-xl border border-gold-600/40 bg-ink-800 px-3 py-2.5 text-[11px] leading-snug text-neutral-200">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
            {t('auth.privacyNote')}
          </p>
          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-neutral-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-moss-500" />
            {t('auth.cloudOnly')}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Compact row shown in settings: account status + open/sign out. */
export function AccountRow({ onOpen }: { onOpen: () => void }) {
  const { t } = useSettings();
  const { userId, email } = useAuth();
  const { openPricing } = useLicense();

  return (
    <button
      type="button"
      onClick={() => {
        if (!userId) onOpen();
        else openPricing();
      }}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-left"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <UserRound className="h-5 w-5 shrink-0 text-gold-400" />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-neutral-100">
            {email ?? t('auth.guestMode')}
          </span>
          <span className="block truncate text-[11px] text-neutral-400">
            {email ? t('settings.account') : t('auth.open')}
          </span>
        </span>
      </span>
    </button>
  );
}

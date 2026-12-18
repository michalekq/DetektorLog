import { useState } from 'react';
import { Check, CreditCard, Loader2, Wallet, X } from 'lucide-react';
import { useSettings } from '@/lib/i18n';

type Method = 'blik' | 'paypal' | 'card';

export function PaymentScreen({ packName, onDone, onCancel }: { packName: string; onDone: () => void; onCancel: () => void }) {
  const [method, setMethod] = useState<Method>('blik');
  const [blik, setBlik] = useState('');
  const [email, setEmail] = useState('');
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [busy, setBusy] = useState(false);
  const { t } = useSettings();

  const valid =
    method === 'blik'
      ? /^\d{6}$/.test(blik)
      : method === 'paypal'
        ? /^\S+@\S+\.\S+$/.test(email)
        : card.replace(/\s/g, '').length >= 12 && /^\d{2}\/\d{2}$/.test(expiry) && /^\d{3,4}$/.test(cvc);

  const pay = () => {
    if (!valid) return;
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      onDone();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-[2500] flex items-end justify-center" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md rounded-t-3xl border-t-2 border-gold-500/60 bg-ink-900 p-5 pb-8 animate-fade-up">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-neutral-50">{t('pay.title')} — {packName}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('col.close')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-700 text-neutral-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-xs text-neutral-400">{t('pay.subtitle')}</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {(
            [
              ['blik', t('pay.blik'), <Wallet key="b" className="h-4 w-4" />],
              ['paypal', t('pay.paypal'), <Wallet key="p" className="h-4 w-4" />],
              ['card', t('pay.card'), <CreditCard key="c" className="h-4 w-4" />],
            ] as const
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMethod(key as Method)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                method === key
                  ? 'border-gold-500 bg-gold-500/15 text-gold-300'
                  : 'border-ink-600 bg-ink-800 text-neutral-200'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3">
          {method === 'blik' && (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-300">{t('pay.blikCode')}</span>
              <input
                value={blik}
                onChange={(e) => setBlik(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                placeholder="123456"
                className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-center font-mono text-xl tracking-[0.4em] text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500"
              />
            </label>
          )}
          {method === 'paypal' && (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-300">{t('pay.paypalEmail')}</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="user@example.com"
                className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
            </label>
          )}
          {method === 'card' && (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-neutral-300">{t('pay.cardNumber')}</span>
                <input
                  value={card}
                  onChange={(e) =>
                    setCard(
                      e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 16)
                        .replace(/(\d{4})(?=\d)/g, '$1 ')
                    )
                  }
                  inputMode="numeric"
                  placeholder="4242 4242 4242 4242"
                  className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-neutral-300">{t('pay.expiry')}</span>
                  <input
                    value={expiry}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setExpiry(v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v);
                    }}
                    placeholder="12/29"
                    className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-neutral-300">{t('pay.cvc')}</span>
                  <input
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="123"
                    className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 font-mono text-sm text-neutral-100 placeholder-neutral-600 outline-none focus:border-gold-500"
                  />
                </label>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={pay}
          disabled={!valid || busy}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3.5 text-base font-extrabold text-ink-950 disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
          {busy ? '…' : t('pay.pay')}
        </button>
      </div>
    </div>
  );
}

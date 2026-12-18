import { useEffect, useState } from 'react';
import {
  Clock,
  Cloud,
  CloudRain,
  CloudSun,
  Droplets,
  Languages,
  Loader2,
  Lock,
  Moon,
  RefreshCw,
  Sun,
  Thermometer,
} from 'lucide-react';
import { fetchWeather, moonPhaseIcon, moonPhaseLabel, type WeatherData } from '@/lib/weather';
import { useSettings, type Lang } from '@/lib/i18n';
import { useLicense } from '@/lib/useLicense';
import {
  getPlanDef,
  loadPlanStarted,
  planExpiry,
} from '@/lib/plans';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'pl', label: 'PL' },
  { code: 'en', label: 'EN' },
  { code: 'en-US', label: 'EN-US' },
  { code: 'de', label: 'DE' },
  { code: 'uk', label: 'UA' },
];

export function LangSwitch() {
  const { lang, setLang } = useSettings();
  return (
    <div className="flex items-center gap-1 rounded-xl border border-ink-600 bg-ink-800/80 px-1.5 py-1 backdrop-blur">
      <Languages className="h-3.5 w-3.5 text-gold-400" />
      {LANGS.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          className={`rounded-md px-2 py-1 text-[11px] font-extrabold transition ${
            lang === code ? 'bg-gold-500 text-ink-950' : 'text-neutral-400'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function usePlanCountdown(): { msLeft: number | null; started: string | null } {
  const { plan, bump } = useLicense();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (plan === 'free') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [plan, bump]);

  const expiry = planExpiry(plan);
  return {
    msLeft: expiry ? Math.max(0, expiry.getTime() - now) : null,
    started: loadPlanStarted(),
  };
}

export function PlanTimer() {
  const { t } = useSettings();
  const { plan, renew } = useLicense();
  const { msLeft, started } = usePlanCountdown();
  const [renewedMsg, setRenewedMsg] = useState(false);

  if (plan === 'free' || msLeft == null) return null;

  const totalSec = Math.floor(msLeft / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const expiry = planExpiry(plan);

  return (
    <div className="rounded-xl border border-gold-600/50 bg-ink-800/80 p-3 backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-gold-400" />
          <span className="text-xs font-bold uppercase tracking-wide text-gold-400">
            {t('plan.timer')}
          </span>
        </div>
        <span className="font-mono text-sm font-extrabold text-neutral-50">
          {d}d {h}h {m}min
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-neutral-300">
        {started && (
          <span>
            {t('plan.activated')}: {fmtDate(started)}
          </span>
        )}
        {expiry && <span>{t('plan.renews')}: {fmtDate(expiry.toISOString())}</span>}
      </div>
      {renewedMsg ? (
        <p className="mt-2 text-[11px] font-bold text-moss-500">{t('plan.renewed')}</p>
      ) : (
        <button
          type="button"
          onClick={() => {
            renew(plan);
            setRenewedMsg(true);
            window.setTimeout(() => setRenewedMsg(false), 4000);
          }}
          className="mt-2 flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-700 px-2.5 py-1.5 text-[11px] font-bold text-neutral-200 transition active:scale-95"
        >
          <RefreshCw className="h-3 w-3 text-gold-400" /> {t('plan.renewNow')}
        </button>
      )}
    </div>
  );
}

export function NightModeToggle() {
  const { night, setNight, t } = useSettings();
  return (
    <button
      type="button"
      onClick={() => setNight(!night)}
      aria-pressed={night}
      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold backdrop-blur transition ${
        night
          ? 'border-red-500/70 bg-red-500/15 text-red-300'
          : 'border-ink-600 bg-ink-800/80 text-neutral-200'
      }`}
    >
      {night ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      {t('top.night')}
    </button>
  );
}

interface FieldWidgetProps {
  lat?: number;
  lon?: number;
}

function weatherIcon(codeHint: WeatherData['temperature'], humidity: number) {
  if (humidity >= 85) return <CloudRain className="h-4 w-4 text-gold-400" />;
  if (humidity >= 60) return <CloudSun className="h-4 w-4 text-gold-400" />;
  if (humidity >= 40) return <Cloud className="h-4 w-4 text-gold-400" />;
  return <Sun className="h-4 w-4 text-gold-400" />;
}

export function FieldWidget({ lat, lon }: FieldWidgetProps) {
  const { t } = useSettings();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setWeather(null);
    setFailed(false);
    fetchWeather(lat, lon)
      .then((w) => alive && setWeather(w))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [lat, lon]);

  const phaseIcon = weather ? moonPhaseIcon(weather.moonPhase) : '🌙';

  return (
    <div className="overflow-hidden rounded-xl border border-gold-600/40 bg-ink-800/80 backdrop-blur">
      {weather ? (
        <div className="flex items-center gap-3 px-3 py-2">
          <span className="text-xl leading-none" aria-label={moonPhaseLabel(weather.moonPhase)}>
            {phaseIcon}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-2 text-sm font-bold text-neutral-100">
              <Thermometer className="h-3.5 w-3.5 text-gold-500" />
              {Math.round(weather.temperature)}°C
              <Droplets className="ml-1 h-3.5 w-3.5 text-gold-500" />
              {weather.humidity}%
              {weatherIcon(weather.temperature, weather.humidity)}
            </span>
            <span className="mt-0.5 truncate text-[11px] font-semibold text-gold-400">
              {weather.soilTip} • {moonPhaseLabel(weather.moonPhase)}
            </span>
          </div>
        </div>
      ) : failed ? (
        <div className="px-3 py-2 text-[12px] font-medium text-neutral-400">
          {t('weather.offline')}
        </div>
      ) : (
        <div className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-neutral-400">
          <Loader2 className="h-4 w-4 animate-spin text-gold-500" /> {t('weather.checking')}
        </div>
      )}
    </div>
  );
}

export function PrivacyLock() {
  const { t } = useSettings();
  return (
    <div className="flex items-center gap-2 rounded-xl border border-gold-600/30 bg-ink-800/80 px-3 py-2 backdrop-blur">
      <Lock className="h-4 w-4 shrink-0 text-gold-400" strokeWidth={2.5} />
      <p className="text-[12px] font-semibold leading-snug text-neutral-100">{t('top.privacy')}</p>
    </div>
  );
}

export function PlanCounter() {
  const { t } = useSettings();
  const { plan, openPricing } = useLicense();
  const def = getPlanDef(plan);

  if (plan !== 'free' && def) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gold-500 bg-gold-500/15 px-3 py-2">
        <span className="text-sm font-extrabold gold-text">{t(def.nameKey)}</span>
        <span className="text-xs font-semibold text-neutral-300">• {t(def.periodKey)}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <div className="rounded-xl border border-ink-600 bg-ink-800 px-3 py-2 text-sm font-bold text-neutral-100">
        {t('plan.free')}
      </div>
      <button
        type="button"
        onClick={() => openPricing()}
        className="rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 px-3.5 py-2 text-sm font-extrabold text-ink-950 shadow-lg shadow-gold-500/20 transition active:scale-95"
      >
        {t('plan.unlock')}
      </button>
    </div>
  );
}

export function ProLockIcon({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-gold-600 to-gold-400 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink-950 ${className ?? ''}`}
    >
      <Lock className="h-3 w-3" strokeWidth={3} /> PRO
    </span>
  );
}

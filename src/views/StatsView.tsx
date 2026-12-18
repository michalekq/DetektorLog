import { useMemo, useState } from 'react';
import { Coins, Download, Gauge, Ruler, Share2, Trophy } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  categoryName,
  metalFromVdi,
  type FindItem,
  type Lang,
} from '@/types';
import { PrivacyLock, FieldWidget, PlanCounter } from '@/components/TopBar';
import { useSettings } from '@/lib/i18n';
import { useLicense } from '@/lib/useLicense';
import { loadGear, type Gear } from '@/lib/gear';
import { computeStatsSummary, generateStatsCard } from '@/lib/statsCard';

interface StatsViewProps {
  finds: FindItem[];
}

export function StatsView({ finds }: StatsViewProps) {
  const { t, lang } = useSettings();
  const { hasFeature, openPricing } = useLicense();
  const [gearList, setGearList] = useState<Gear[]>(() => loadGear());
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const shareAllowed = hasFeature('postcard');

  const stats = useMemo(() => {
    const total = finds.length;
    const avgVdi = total > 0 ? finds.reduce((s, f) => s + f.vdi, 0) / total : 0;
    const avgDepth = total > 0 ? finds.reduce((s, f) => s + f.depthCm, 0) / total : 0;

    const byCategory = CATEGORIES.map((c) => ({
      category: c,
      count: finds.filter((f) => f.category === c).length,
    })).filter((b) => b.count > 0);

    const byMetal = new Map<string, number>();
    finds.forEach((f) => {
      const label = metalFromVdi(f.vdi).label;
      byMetal.set(label, (byMetal.get(label) ?? 0) + 1);
    });
    const metalCounts: { label: string; count: number }[] = [];
    byMetal.forEach((count, label) => metalCounts.push({ label, count }));
    metalCounts.sort((a, b) => b.count - a.count);
    const topMetal: { label: string; count: number } | null = metalCounts[0] ?? null;

    // per-gear stats
    const gearStats = gearList.map((g) => {
      const own = finds.filter((f) => f.gearId === g.id);
      const avgVdiGear =
        own.length > 0 ? own.reduce((s, f) => s + f.vdi, 0) / own.length : 0;
      return { gear: g, count: own.length, avgVdi: avgVdiGear };
    });
    const unassigned = finds.filter((f) => !f.gearId || !gearList.some((g) => g.id === f.gearId)).length;

    return { total, avgVdi, avgDepth, byCategory, topMetal, gearStats, unassigned };
  }, [finds, gearList]);

  // Pie chart geometry (conic-gradient based)
  const pieSegments = (() => {
    let acc = 0;
    return stats.byCategory.map(({ category, count }) => {
      const start = (acc / Math.max(1, stats.total)) * 360;
      acc += count;
      const end = (acc / Math.max(1, stats.total)) * 360;
      return { category, count, start, end };
    });
  })();

  const pieGradient =
    stats.byCategory.length > 0
      ? pieSegments
          .map(({ category, start, end }) => `${CATEGORY_META[category].color} ${start}deg ${end}deg`)
          .join(', ')
      : undefined;

  const shareFb = () => {
    if (!shareAllowed) {
      openPricing(t('stats.sharePreview'));
      return;
    }
    const summary = computeStatsSummary(finds, gearList);
    const labels: Record<string, string> = {
      title: t('stats.summaryTitle'),
      mainDetector: t('stats.mainDetector'),
      finds: t('stats.finds'),
      coins: t('stats.coins'),
      topCat: t('stats.topCat'),
      avgDepth: t('stats.avgDepth'),
      topVdi: t('stats.topVdi'),
      none: t('stats.none'),
      footer: t('postcard.footer'),
    };
    const url = generateStatsCard(summary, labels, lang as Lang);
    setCardUrl(url);
  };

  const downloadCard = () => {
    if (!cardUrl) return;
    const a = document.createElement('a');
    a.href = cardUrl;
    a.download = 'detektorlog-podsumowanie.png';
    a.click();
  };

  return (
    <div className="space-y-4 pb-6">
      <PrivacyLock />
      <FieldWidget />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('stats.title')}</h1>
        <PlanCounter />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard
          icon={<Coins className="h-5 w-5 text-gold-400" />}
          label={t('stats.finds')}
          value={String(stats.total)}
        />
        <StatCard
          icon={<Gauge className="h-5 w-5 text-gold-400" />}
          label={t('stats.avgVdi')}
          value={stats.total ? stats.avgVdi.toFixed(1) : '—'}
        />
        <StatCard
          icon={<Ruler className="h-5 w-5 text-gold-400" />}
          label={t('stats.avgDepth')}
          value={stats.total ? `${Math.round(stats.avgDepth)} cm` : '—'}
        />
      </div>

      {/* FB share card */}
      <div className="relative">
        <button
          type="button"
          onClick={shareFb}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3.5 text-sm font-extrabold text-ink-950 shadow-lg shadow-gold-500/20 transition active:scale-[0.98]"
        >
          <Share2 className="h-5 w-5" /> {t('stats.shareFb')}
          {!shareAllowed && (
            <span className="rounded-md bg-ink-950/85 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-gold-400">
              PRO
            </span>
          )}
        </button>
        {!shareAllowed && (
          <p className="mt-1.5 text-center text-[11px] font-semibold text-gold-400">
            {t('stats.sharePreview')}
          </p>
        )}
      </div>

      {cardUrl && (
        <div className="fixed inset-0 z-[1500] flex items-center justify-center p-4" role="dialog" aria-modal>
          <button
            type="button"
            aria-label={t('col.close')}
            onClick={() => setCardUrl(null)}
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-gold-500/50 bg-ink-900 p-4 animate-fade-up">
            <img src={cardUrl} alt={t('stats.summaryTitle')} className="w-full rounded-xl" />
            <button
              type="button"
              onClick={downloadCard}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950"
            >
              <Download className="h-4 w-4" /> {t('stats.downFb')}
            </button>
            <button
              type="button"
              onClick={() => setCardUrl(null)}
              className="mt-2 w-full rounded-xl border border-ink-600 bg-ink-800 py-2.5 text-sm font-bold text-neutral-200"
            >
              {t('col.close')}
            </button>
          </div>
        </div>
      )}

      {stats.topMetal && (
        <div className="flex items-center gap-3 rounded-2xl border border-gold-600/40 bg-ink-800/70 p-4 backdrop-blur">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-500/15">
            <Trophy className="h-5 w-5 text-gold-400" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              {t('stats.topMetal')}
            </p>
            <p className="text-base font-extrabold" style={{ color: metalFromVdiColor(stats.topMetal.label) }}>
              {stats.topMetal.label}
            </p>
            <p className="text-xs text-neutral-400">
              {stats.topMetal.count} / {stats.total}
            </p>
          </div>
        </div>
      )}

      {/* Per-gear charts */}
      {gearList.length > 0 && (
        <section className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
          <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-gold-400">
            {t('stats.charts')}
          </h2>
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                {t('stats.byDetector')}
              </p>
              <ul className="space-y-2">
                {stats.gearStats.map(({ gear, count }) => {
                  const max = Math.max(...stats.gearStats.map((s) => s.count), 1);
                  return (
                    <li key={gear.id} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate font-bold text-neutral-100">
                          {gear.detector}
                        </span>
                        <span className="shrink-0 font-mono font-bold text-gold-400">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-ink-700">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 transition-all"
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {stats.unassigned > 0 && (
                <p className="mt-2 text-[11px] text-neutral-500">
                  {t('equip.none')}: {stats.unassigned}
                </p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                {t('stats.vdiByDetector')}
              </p>
              <ul className="space-y-2">
                {stats.gearStats.map(({ gear, avgVdi, count }) => (
                  <li
                    key={gear.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-ink-600 bg-ink-700/50 px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 truncate font-bold text-neutral-100">
                      {gear.detector} • {gear.coil}
                    </span>
                    <span className="shrink-0 font-mono text-sm font-extrabold text-gold-400">
                      {count > 0 ? avgVdi.toFixed(1) : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-gold-400">
          {t('add.category')}
        </h2>
        {stats.total === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">{t('stats.addHint')}</p>
        ) : (
          <div className="flex items-center gap-5">
            <div
              className="relative h-36 w-36 shrink-0 rounded-full"
              style={{
                background: pieGradient
                  ? `conic-gradient(${pieGradient})`
                  : 'conic-gradient(#1C2027 0deg 360deg)',
              }}
              role="img"
              aria-label={t('add.category')}
            >
              <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-ink-900">
                <span className="font-mono text-xl font-extrabold text-gold-400">{stats.total}</span>
                <span className="text-[9px] font-bold uppercase tracking-wide text-neutral-400">
                  {t('stats.together')}
                </span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2">
              {pieSegments.map(({ category, count }) => (
                <li key={category} className="flex items-center gap-2 text-sm">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: CATEGORY_META[category].color }}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-neutral-100">
                    {CATEGORY_META[category].icon} {categoryName(category, lang as Lang)}
                  </span>
                  <span className="font-mono text-xs font-bold text-neutral-300">
                    {count} • {Math.round((count / stats.total) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function metalFromVdiColor(label: string): string {
  if (label.startsWith('Żelazo') || label.startsWith('Залізо')) return '#9ca3af';
  if (label.startsWith('Folia') || label.startsWith('Фольга')) return '#EED88A';
  if (label.startsWith('Brąz') || label.startsWith('Бронза')) return '#cd8f52';
  if (label.startsWith('Miedź') || label.startsWith('Мідь')) return '#e3b06e';
  return '#f5e3ae';
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-ink-600/60 bg-ink-800/70 py-4 text-center backdrop-blur">
      {icon}
      <span className="font-mono text-2xl font-extrabold text-neutral-50">{value}</span>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
        {label}
      </span>
    </div>
  );
}

import { useMemo } from 'react';
import { Coins, Gauge, Ruler, Trophy } from 'lucide-react';
import { CATEGORIES, CATEGORY_META, metalFromVdi, type FindItem } from '@/types';
import { PrivacyLock, FieldWidget, PlanCounter } from '@/components/TopBar';

interface StatsViewProps {
  finds: FindItem[];
}

export function StatsView({ finds }: StatsViewProps) {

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

    return { total, avgVdi, avgDepth, byCategory, topMetal };
  }, [finds]);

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

  return (
    <div className="space-y-4 pb-6">
      <PrivacyLock />
      <FieldWidget />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">Statystyki</h1>
        <PlanCounter />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard
          icon={<Coins className="h-5 w-5 text-gold-400" />}
          label="Znaleziska"
          value={String(stats.total)}
        />
        <StatCard
          icon={<Gauge className="h-5 w-5 text-gold-400" />}
          label="Śr. VDI"
          value={stats.total ? stats.avgVdi.toFixed(1) : '—'}
        />
        <StatCard
          icon={<Ruler className="h-5 w-5 text-gold-400" />}
          label="Śr. głęb."
          value={stats.total ? `${Math.round(stats.avgDepth)} cm` : '—'}
        />
      </div>

      {stats.topMetal && (
        <div className="flex items-center gap-3 rounded-2xl border border-gold-600/40 bg-ink-800/70 p-4 backdrop-blur">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold-500/15">
            <Trophy className="h-5 w-5 text-gold-400" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              Najczęstszy metal
            </p>
            <p className="text-base font-extrabold" style={{ color: metalFromVdiColor(stats.topMetal.label) }}>
              {stats.topMetal.label}
            </p>
            <p className="text-xs text-neutral-400">
              {stats.topMetal.count} z {stats.total} znalezisk
            </p>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-gold-400">
          Podział na kategorie
        </h2>
        {stats.total === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-500">
            Dodaj znaleziska, aby zobaczyć statystyki.
          </p>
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
              aria-label="Wykres kołowy kategorii"
            >
              <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-ink-900">
                <span className="font-mono text-xl font-extrabold text-gold-400">{stats.total}</span>
                <span className="text-[9px] font-bold uppercase tracking-wide text-neutral-400">
                  razem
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
                    {CATEGORY_META[category].icon} {category}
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
  // reuse the palette from types via a representative VDI
  if (label.startsWith('Żelazo')) return '#9ca3af';
  if (label.startsWith('Folia')) return '#EED88A';
  if (label.startsWith('Brąz')) return '#cd8f52';
  if (label.startsWith('Miedź')) return '#e3b06e';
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

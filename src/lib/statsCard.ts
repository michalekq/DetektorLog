import { categoryName, terrainName, metalFromVdi, type FindItem } from '@/types';
import type { Lang } from '@/types';
import type { Gear } from '@/lib/gear';

interface StatsSummary {
  total: number;
  coins: number;
  topCategory: string | null;
  avgDepth: number;
  topVdi: number | null;
  mainGear: Gear | null;
}

export function computeStatsSummary(finds: FindItem[], gearList: Gear[]): StatsSummary {
  const total = finds.length;
  const coins = finds.filter((f) => f.category === 'Moneta').length;

  const catCount = new Map<string, number>();
  finds.forEach((f) => catCount.set(f.category, (catCount.get(f.category) ?? 0) + 1));
  let topCategory: string | null = null;
  let best = 0;
  catCount.forEach((n, c) => {
    if (n > best) {
      best = n;
      topCategory = c;
    }
  });

  const avgDepth = total ? finds.reduce((s, f) => s + f.depthCm, 0) / total : 0;

  const vdiCount = new Map<number, number>();
  finds.forEach((f) => vdiCount.set(f.vdi, (vdiCount.get(f.vdi) ?? 0) + 1));
  let topVdi: number | null = null;
  let bestVdi = 0;
  vdiCount.forEach((n, v) => {
    if (n > bestVdi) {
      bestVdi = n;
      topVdi = v;
    }
  });

  // main gear = the gear attached to the most finds (falls back to first gear)
  const gearCount = new Map<string, number>();
  finds.forEach((f) => {
    if (f.gearId) gearCount.set(f.gearId, (gearCount.get(f.gearId) ?? 0) + 1);
  });
  let mainGear: Gear | null = gearList[0] ?? null;
  let bestGear = 0;
  gearCount.forEach((n, id) => {
    if (n > bestGear) {
      bestGear = n;
      mainGear = gearList.find((g) => g.id === id) ?? mainGear;
    }
  });

  return { total, coins, topCategory, avgDepth, topVdi, mainGear };
}

/**
 * Renders the "Podsumowanie Odkrywcy" share card (720×900) in the
 * dark-gold style. Never includes GPS coordinates.
 */
export function generateStatsCard(
  summary: StatsSummary,
  labels: Record<string, string>,
  lang: Lang
): string {
  const W = 720;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#12151c');
  bg.addColorStop(1, '#0c0e13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // subtle gold corner ornaments
  ctx.strokeStyle = 'rgba(212,175,55,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  ctx.textBaseline = 'middle';

  // ── Title ──
  ctx.textAlign = 'center';
  ctx.font = '900 44px Inter, sans-serif';
  ctx.fillStyle = '#EED88A';
  ctx.fillText(labels.title, W / 2, 92);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 110, 130);
  ctx.lineTo(W / 2 + 110, 130);
  ctx.stroke();

  // ── Main detector + coil ──
  ctx.font = '700 30px Inter, sans-serif';
  ctx.fillStyle = '#ffffff';
  const gearLine = summary.mainGear
    ? `${summary.mainGear.detector} • ${summary.mainGear.coil}`
    : labels.none;
  ctx.fillText(gearLine, W / 2, 196);
  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(labels.mainDetector, W / 2, 232);

  // ── Stat rows ──
  const rows: [string, string][] = [
    [labels.finds, String(summary.total)],
    [labels.coins, String(summary.coins)],
    [labels.topCat, summary.topCategory ? categoryName(summary.topCategory as FindItem['category'], lang) : labels.none],
    [labels.avgDepth, `${Math.round(summary.avgDepth)} cm`],
    [labels.topVdi, summary.topVdi != null ? String(summary.topVdi) : labels.none],
  ];

  let y = 300;
  for (const [label, value] of rows) {
    // row card
    ctx.fillStyle = 'rgba(28,32,39,0.85)';
    ctx.beginPath();
    ctx.roundRect(60, y - 38, W - 120, 76, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212,175,55,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(label, 92, y);

    ctx.textAlign = 'right';
    ctx.font = '800 30px Inter, sans-serif';
    ctx.fillStyle = '#EED88A';
    ctx.fillText(value, W - 92, y);

    y += 96;
  }

  // ── VDI metal hint under top VDI ──
  if (summary.topVdi != null) {
    const metal = metalFromVdi(summary.topVdi);
    ctx.textAlign = 'center';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillStyle = metal.color;
    ctx.fillText(metal.label, W / 2, y + 4);
  }

  // ── Footer logo ──
  ctx.fillStyle = 'rgba(10,12,16,0.9)';
  ctx.fillRect(18, H - 92, W - 36, 74);
  ctx.beginPath();
  ctx.arc(W / 2 - 96, H - 55, 20, 0, Math.PI * 2);
  const logoGrad = ctx.createLinearGradient(W / 2 - 116, H - 75, W / 2 - 76, H - 35);
  logoGrad.addColorStop(0, '#EED88A');
  logoGrad.addColorStop(0.5, '#D4AF37');
  logoGrad.addColorStop(1, '#B08D26');
  ctx.fillStyle = logoGrad;
  ctx.fill();
  ctx.fillStyle = '#0F1115';
  ctx.font = '900 22px Inter, sans-serif';
  ctx.fillText('D', W / 2 - 96, H - 54);

  ctx.textAlign = 'left';
  ctx.font = '900 28px Inter, sans-serif';
  ctx.fillStyle = '#EED88A';
  ctx.fillText('DetektorLog', W / 2 - 66, H - 62);
  ctx.font = '600 16px Inter, sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(labels.footer, W / 2 - 66, H - 40);

  // terrain/date line removed deliberately: no GPS, no locations
  void terrainName;
  void lang;

  return canvas.toDataURL('image/png');
}

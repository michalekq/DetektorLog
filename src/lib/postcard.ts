import { CATEGORY_META, categoryName, terrainName, metalFromVdi, type FindItem, type Lang } from '@/types';
import { getBlob } from '@/lib/db';

export function isProPostcard(): boolean {
  try {
    return localStorage.getItem('detektorlog.pro') === '1';
  } catch {
    return false;
  }
}

function formatDate(iso: string, lang: Lang): string {
  const locale = lang === 'pl' ? 'pl-PL' : lang === 'de' ? 'de-DE' : lang === 'uk' ? 'uk-UA' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) return lines;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/**
 * Renders a shareable postcard (720×960) with photo, name, category,
 * depth, VDI and metal type. Never includes GPS coordinates.
 * Watermark is added for non-PRO users.
 */
export async function generatePostcard(
  item: FindItem,
  photoUrl: string | null,
  lang: Lang = 'pl',
  footer = 'DetektorLog',
  subtitle = 'DZIENNIK POSZUKIWACZA'
): Promise<string> {
  const W = 720;
  const H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Background
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(0, 0, W, H);

  // ── Top header: logo mark + app name ──
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(0, 0, W, 86);

  // logo mark: golden circle with a shovel-ish dot pattern
  ctx.beginPath();
  ctx.arc(52, 43, 24, 0, Math.PI * 2);
  const logoGrad = ctx.createLinearGradient(28, 19, 76, 67);
  logoGrad.addColorStop(0, '#EED88A');
  logoGrad.addColorStop(0.5, '#D4AF37');
  logoGrad.addColorStop(1, '#B08D26');
  ctx.fillStyle = logoGrad;
  ctx.fill();
  ctx.fillStyle = '#0F1115';
  ctx.font = '900 26px Inter, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText('D', 52, 45);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 32px Inter, sans-serif';
  ctx.fillStyle = '#EED88A';
  ctx.fillText('DetektorLog', 92, 42);
  ctx.font = '600 16px Inter, sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(subtitle, 92, 66);

  // Photo area (with golden frame)
  const photoTop = 102;
  const photoH = 540;
  const frame = 6;

  // golden frame backdrop
  const frameGrad = ctx.createLinearGradient(0, photoTop, W, photoTop + photoH);
  frameGrad.addColorStop(0, '#B08D26');
  frameGrad.addColorStop(0.5, '#EED88A');
  frameGrad.addColorStop(1, '#B08D26');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(28, photoTop, W - 56, photoH, 14);
  ctx.fill();

  // photo clipped inside frame
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(28 + frame, photoTop + frame, W - 56 - frame * 2, photoH - frame * 2, 10);
  ctx.clip();
  if (photoUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = photoUrl;
    });
    if (img) {
      const iw = W - 56 - frame * 2;
      const ih = photoH - frame * 2;
      const scale = Math.max(iw / img.width, ih / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, 28 + frame + (iw - dw) / 2, photoTop + frame + (ih - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#1C2027';
      ctx.fillRect(28 + frame, photoTop + frame, W - 56 - frame * 2, photoH - frame * 2);
    }
  } else {
    ctx.fillStyle = '#1C2027';
    ctx.fillRect(28 + frame, photoTop + frame, W - 56 - frame * 2, photoH - frame * 2);
  }
  ctx.restore();

  // ── Info section ──
  const infoTop = photoTop + photoH + 30;
  const meta = CATEGORY_META[item.category];

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '36px Inter, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(meta.icon, 40, infoTop);

  ctx.font = '800 38px Inter, sans-serif';
  const nameLines = wrapText(ctx, item.name, W - 140, 2);
  nameLines.forEach((l, i) => ctx.fillText(l, 96, infoTop - 2 + i * 46));

  let y = infoTop + Math.max(1, nameLines.length) * 46 + 12;

  // VDI chip with metal label
  const metal = metalFromVdi(item.vdi, lang);
  ctx.font = '700 24px Inter, sans-serif';
  const chip1 = `VDI ${item.vdi} • ${metal.label}`;
  const chip2 = `${item.depthCm} cm`;
  const w1 = ctx.measureText(chip1).width + 36;
  const w2 = ctx.measureText(chip2).width + 36;

  const drawChip = (x: number, w: number, label: string, bg: string, fg: string) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 46, 23);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(label, x + 18, y + 10);
  };

  drawChip(40, w1, chip1, metal.color, '#0F1115');
  drawChip(40 + w1 + 14, w2, chip2, '#1C2027', '#ffffff');
  y += 46 + 24;

  // Category + terrain + date
  ctx.font = '500 24px Inter, sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(`${categoryName(item.category, lang)} • ${terrainName(item.terrain, lang)} • ${formatDate(item.createdAt, lang)}`, 40, y);

  // ── Bottom watermark ──
  ctx.fillStyle = 'rgba(15,17,21,0.85)';
  ctx.fillRect(0, H - 64, W, 64);
  ctx.font = '600 22px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isProPostcard() ? '#EED88A' : '#b9bfc9';
  ctx.fillText(footer, W - 28, H - 32);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  return canvas.toDataURL('image/png');
}

export async function resolvePhotoUrl(item: FindItem): Promise<string | null> {
  if (item.photoId) {
    const blob = await getBlob(item.photoId);
    if (blob) return URL.createObjectURL(blob);
    return null;
  }
  const { SEED_PHOTO_URLS } = await import('@/lib/storage');
  return SEED_PHOTO_URLS[item.id] ?? null;
}

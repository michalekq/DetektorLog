import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { Hand, Trash2 } from 'lucide-react';

export interface OldMapLayer {
  imageUrl: string;
  opacity: number;
  /** Geographic center of the overlay. */
  lat: number;
  lon: number;
  /** Overlay size in degrees latitude (height) at scale 100%. */
  sizeDeg: number;
  aspect: number; // width / height
}

/** Base height (deg) of a freshly uploaded map at 0% scale. */
export const BASE_SIZE_DEG = 0.02;

export function OldMapOverlay({
  layer,
  onChange,
}: {
  layer: OldMapLayer;
  onChange: (next: OldMapLayer) => void;
}) {
  const map = useMap();
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const aspectRef = useRef(layer.aspect);
  // current layer values for the drag handlers (which bind once)
  const layerRef = useRef(layer);
  layerRef.current = layer;

  useEffect(() => {
    aspectRef.current = layer.aspect;
  }, [layer.aspect]);

  // Uploaded image overlay
  useEffect(() => {
    if (!layer.imageUrl) return undefined;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      aspectRef.current = img.naturalWidth / Math.max(1, img.naturalHeight);
      const cur = layerRef.current;
      const bounds = L.latLngBounds(
        [cur.lat - cur.sizeDeg / 2, cur.lon - (cur.sizeDeg * aspectRef.current) / 2],
        [cur.lat + cur.sizeDeg / 2, cur.lon + (cur.sizeDeg * aspectRef.current) / 2]
      );
      overlayRef.current?.remove();
      const overlay = L.imageOverlay(layer.imageUrl, bounds, {
        opacity: cur.opacity,
        className: 'map-overlay-layer',
        interactive: true,
      }).addTo(map);
      overlayRef.current = overlay;
      const el = overlay.getElement();
      if (el) {
        el.style.pointerEvents = 'auto';
        el.style.zIndex = '600';
        el.style.touchAction = 'none';
      }
    };
    img.src = layer.imageUrl;

    return () => {
      cancelled = true;
      overlayRef.current?.remove();
      overlayRef.current = null;
    };
    // recreate only when the image changes; opacity/bounds update separately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.imageUrl, map]);

  useEffect(() => {
    tilesOpacity(layer.opacity);
  }, [layer.opacity]);

  function tilesOpacity(op: number) {
    overlayRef.current?.setOpacity(op);
  }

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const bounds = L.latLngBounds(
      [layer.lat - layer.sizeDeg / 2, layer.lon - (layer.sizeDeg * aspectRef.current) / 2],
      [layer.lat + layer.sizeDeg / 2, layer.lon + (layer.sizeDeg * aspectRef.current) / 2]
    );
    overlay.setBounds(bounds);
  }, [layer.lat, layer.lon, layer.sizeDeg]);

  // One-finger drag on the overlay image itself while align mode is on.
  useEffect(() => {
    const mapEl = map.getContainer();
    let active = false;
    let lastCenter: L.LatLng | null = null;
    let dragging = false;

    const centerOf = (touches: Touch[]) => {
      const pts = touches.map((t) => map.mouseEventToLatLng(t as unknown as MouseEvent));
      return L.latLng(
        pts.reduce((s, p) => s + p.lat, 0) / pts.length,
        pts.reduce((s, p) => s + p.lng, 0) / pts.length
      );
    };

    const applyBounds = (cur: OldMapLayer) => {
      const overlay = overlayRef.current;
      if (!overlay) return;
      const size = cur.sizeDeg;
      overlay.setBounds(
        L.latLngBounds(
          [cur.lat - size / 2, cur.lon - (size * aspectRef.current) / 2],
          [cur.lat + size / 2, cur.lon + (size * aspectRef.current) / 2]
        )
      );
    };

    const onImg = (target: EventTarget | null) => {
      const el = overlayRef.current?.getElement();
      return !!el && (target === el || el.contains(target as Node));
    };

    const startAt = (clientX: number, clientY: number, e: Event) => {
      e.preventDefault();
      lastCenter = map.containerPointToLatLng(L.point(clientX - mapEl.getBoundingClientRect().left, clientY - mapEl.getBoundingClientRect().top));
      dragging = true;
    };

    const moveAt = (clientX: number, clientY: number, e: Event) => {
      if (!dragging || !lastCenter) return;
      e.preventDefault();
      const c = map.containerPointToLatLng(L.point(clientX - mapEl.getBoundingClientRect().left, clientY - mapEl.getBoundingClientRect().top));
      const cur = layerRef.current;
      const next = { ...cur, lat: cur.lat + (c.lat - lastCenter.lat), lon: cur.lon + (c.lng - lastCenter.lng) };
      layerRef.current = next;
      lastCenter = c;
      applyBounds(next);
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      lastCenter = null;
      if (active) onChange(layerRef.current);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1 || !onImg(e.target)) return;
      startAt(e.touches[0].clientX, e.touches[0].clientY, e);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      moveAt(e.touches[0].clientX, e.touches[0].clientY, e);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (!active || !onImg(e.target)) return;
      startAt(e.clientX, e.clientY, e);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!active) return;
      moveAt(e.clientX, e.clientY, e);
    };

    const setAlign = (e: Event) => {
      active = (e as CustomEvent<boolean>).detail;
      mapEl.style.touchAction = active ? 'none' : '';
      const el = overlayRef.current?.getElement();
      if (el) {
        el.style.pointerEvents = 'auto';
        el.style.zIndex = '600';
        el.style.touchAction = 'none';
      }
      if (active) map.dragging.disable();
      else map.dragging.enable();
    };

    window.addEventListener('oldmap-align', setAlign);
    mapEl.addEventListener('touchstart', onTouchStart, { passive: false });
    mapEl.addEventListener('touchmove', onTouchMove, { passive: false });
    mapEl.addEventListener('touchend', endDrag);
    mapEl.addEventListener('touchcancel', endDrag);
    mapEl.addEventListener('mousedown', onMouseDown);
    mapEl.addEventListener('mousemove', onMouseMove);
    mapEl.addEventListener('mouseup', endDrag);
    return () => {
      window.removeEventListener('oldmap-align', setAlign);
      mapEl.removeEventListener('touchstart', onTouchStart);
      mapEl.removeEventListener('touchmove', onTouchMove);
      mapEl.removeEventListener('touchend', endDrag);
      mapEl.removeEventListener('touchcancel', endDrag);
      mapEl.removeEventListener('mousedown', onMouseDown);
      mapEl.removeEventListener('mousemove', onMouseMove);
      mapEl.removeEventListener('mouseup', endDrag);
      map.dragging.enable();
      mapEl.classList.remove('old-map-aligning');
    };
  }, [map, onChange]);

  return null;
}

interface OldMapPanelProps {
  layer: OldMapLayer | null;
  labels: {
    overlayOn: string;
    howFit: string;
    opacity: string;
    uploadOther: string;
    upload: string;
    fitHelp: string;
    remove: string;
    align: string;
    alignOff: string;
    scale: string;
    dragHint: string;
  };
  aligning?: boolean;
  onAlignChange?: (on: boolean) => void;
  onPick: (file: File) => void;
  onChange: (next: OldMapLayer) => void;
  onRemove: () => void;
}

export function OldMapPanel({ layer, labels, aligning: aligningProp, onAlignChange, onPick, onChange, onRemove }: OldMapPanelProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [aligningState, setAligningState] = useState(false);
  const aligning = aligningProp ?? aligningState;
  const fileRef = useRef<HTMLInputElement>(null);

  const setAlign = (on: boolean) => {
    setAligningState(on);
    onAlignChange?.(on);
    window.dispatchEvent(new CustomEvent('oldmap-align', { detail: on }));
  };

  const toggleAlign = () => setAlign(!aligning);

  useEffect(
    () => () => {
      window.dispatchEvent(new CustomEvent('oldmap-align', { detail: false }));
    },
    []
  );

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
          e.target.value = '';
        }}
      />
      {layer ? (
        <div className="space-y-2 rounded-xl border border-gold-600/50 bg-ink-800 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-gold-400">
              {labels.overlayOn}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="rounded-lg border border-ink-600 px-2.5 py-1 text-[11px] font-bold text-neutral-300"
              >
                {labels.howFit}
              </button>
              <button
                type="button"
                onClick={onRemove}
                aria-label={labels.remove}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/20 text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAlign}
            className={`flex w-full items-center justify-center gap-2 rounded-lg border py-2 text-xs font-extrabold transition ${
              aligning
                ? 'border-gold-500 bg-gold-500/20 text-gold-300'
                : 'border-ink-600 bg-ink-700 text-neutral-200'
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
            {aligning ? labels.alignOff : labels.align}
          </button>
          {aligning && <p className="text-[11px] leading-snug text-neutral-400">{labels.dragHint}</p>}

          <label className="block">
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-xs font-medium text-neutral-300">{labels.opacity}</span>
              <span className="font-mono text-sm font-bold text-gold-400">
                {Math.round(layer.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(layer.opacity * 100)}
              onChange={(e) => onChange({ ...layer, opacity: Number(e.target.value) / 100 })}
              className="w-full accent-gold-500"
              aria-label={`${labels.opacity}: 0–100%`}
            />
          </label>

          <label className="block">
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-xs font-medium text-neutral-300">{labels.scale}</span>
              <span className="font-mono text-sm font-bold text-gold-400">
                {Math.round((layer.sizeDeg / BASE_SIZE_DEG - 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={-10}
              max={1000}
              step={5}
              value={Math.min(1000, Math.max(-10, Math.round((layer.sizeDeg / BASE_SIZE_DEG - 1) * 100)))}
              onChange={(e) => {
                const scale = Number(e.target.value);
                const sizeDeg = BASE_SIZE_DEG * (1 + scale / 100);
                onChange({ ...layer, sizeDeg });
              }}
              className="w-full accent-gold-500"
              aria-label={`${labels.scale}: -10–1000%`}
            />
          </label>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-lg border border-ink-600 bg-ink-700 py-2 text-xs font-bold text-neutral-200"
          >
            {labels.uploadOther}
          </button>
          {showHelp && (
            <p className="rounded-lg bg-ink-700 px-3 py-2 text-[11px] leading-relaxed text-neutral-300">
              {labels.fitHelp}
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full rounded-xl border border-gold-600/50 bg-ink-800 py-3 text-sm font-bold text-gold-300"
        >
          {labels.upload}
        </button>
      )}
    </div>
  );
}

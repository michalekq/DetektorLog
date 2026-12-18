import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { Layers, Move, Trash2 } from 'lucide-react';

export interface OldMapLayer {
  imageUrl: string;
  opacity: number;
  /** Geographic center of the overlay. */
  lat: number;
  lon: number;
  /** Overlay size in degrees latitude (height); width follows image aspect. */
  sizeDeg: number;
  aspect: number; // width / height
  /** Tile source for ready-made layers (no image file). */
  tileUrl?: string;
  /** WMS source for ready-made layers. */
  wmsUrl?: string;
  wmsLayers?: string;
}

export const READY_MADE_LAYERS: { id: string; labelKey: string; layer: OldMapLayer }[] = [
  {
    id: 'ohm',
    labelKey: 'map.ohm',
    layer: {
      imageUrl: '',
      opacity: 0.55,
      lat: 52.2318,
      lon: 20.9872,
      sizeDeg: 0.02,
      aspect: 1.4,
      tileUrl: 'https://tiles.openhistoricalmap.org/ohm/{z}/{x}/{y}.png',
    },
  },
  {
    id: 'orto-arch',
    labelKey: 'map.ortoArch',
    layer: {
      imageUrl: '',
      opacity: 0.55,
      lat: 52.2318,
      lon: 20.9872,
      sizeDeg: 0.02,
      aspect: 1.4,
      wmsUrl: 'https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/ArchivalTimed',
      wmsLayers: 'Raster',
    },
  },
];

export function OldMapOverlay({ layer }: { layer: OldMapLayer }) {
  const map = useMap();
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const wmsRef = useRef<L.TileLayer.WMS | null>(null);
  const aspectRef = useRef(layer.aspect);
  // current layer values for the pinch/drag handlers (which bind once)
  const layerRef = useRef(layer);
  layerRef.current = layer;

  useEffect(() => {
    aspectRef.current = layer.aspect;
  }, [layer.aspect]);

  // Ready-made tile / WMS sources render instead of an uploaded image
  useEffect(() => {
    if (layer.tileUrl) {
      const tiles = L.tileLayer(layer.tileUrl, { opacity: layer.opacity });
      tiles.addTo(map);
      tilesRef.current = tiles;
      return () => {
        tiles.remove();
        tilesRef.current = null;
      };
    }
    if (layer.wmsUrl) {
      const wms = L.tileLayer.wms(layer.wmsUrl, {
        layers: layer.wmsLayers ?? '',
        format: 'image/png',
        transparent: true,
        version: '1.1.1',
        opacity: layer.opacity,
        attribution: 'GUGiK PZGiK',
      });
      wms.addTo(map);
      wmsRef.current = wms;
      return () => {
        wms.remove();
        wmsRef.current = null;
      };
    }
    return undefined;
    // opacity is applied by a separate effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, layer.tileUrl, layer.wmsUrl, layer.wmsLayers]);

  useEffect(() => {
    tilesRef.current?.setOpacity(layer.opacity);
    wmsRef.current?.setOpacity(layer.opacity);
    overlayRef.current?.setOpacity(layer.opacity);
  }, [layer.opacity]);

  // Uploaded image overlay
  useEffect(() => {
    if (!layer.imageUrl) return undefined;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      aspectRef.current = img.naturalWidth / Math.max(1, img.naturalHeight);
      const bounds = L.latLngBounds(
        [layer.lat - layer.sizeDeg / 2, layer.lon - (layer.sizeDeg * aspectRef.current) / 2],
        [layer.lat + layer.sizeDeg / 2, layer.lon + (layer.sizeDeg * aspectRef.current) / 2]
      );
      overlayRef.current?.remove();
      const overlay = L.imageOverlay(layer.imageUrl, bounds, {
        opacity: layer.opacity,
        className: 'map-overlay-layer',
        interactive: false,
      }).addTo(map);
      overlayRef.current = overlay;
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
    const overlay = overlayRef.current;
    if (!overlay) return;
    const bounds = L.latLngBounds(
      [layer.lat - layer.sizeDeg / 2, layer.lon - (layer.sizeDeg * aspectRef.current) / 2],
      [layer.lat + layer.sizeDeg / 2, layer.lon + (layer.sizeDeg * aspectRef.current) / 2]
    );
    overlay.setBounds(bounds);
  }, [layer.lat, layer.lon, layer.sizeDeg]);

  // Drag & pinch alignment directly on the map (one finger moves the overlay,
  // two fingers scale it) — active while align mode is on.
  useEffect(() => {
    const mapEl = map.getContainer();
    let active = false;
    let pinchStartDist = 0;
    let pinchStartSize = 0;
    let lastCenter: L.LatLng | null = null;
    const getTouches = (e: TouchEvent) => Array.from(e.touches);

    const centerOf = (touches: Touch[]) => {
      const pts = touches.map((t) => map.mouseEventToLatLng(t as unknown as MouseEvent));
      return L.latLng(
        pts.reduce((s, p) => s + p.lat, 0) / pts.length,
        pts.reduce((s, p) => s + p.lng, 0) / pts.length
      );
    };

    const onStart = (e: TouchEvent) => {
      if (!active) return;
      e.preventDefault();
      const touches = getTouches(e);
      if (touches.length === 1) {
        lastCenter = centerOf(touches);
      } else if (touches.length >= 2) {
        const [a, b] = touches;
        pinchStartDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        pinchStartSize = layerRef.current.sizeDeg;
        lastCenter = null;
      }
    };
    const onMove = (e: TouchEvent) => {
      if (!active) return;
      e.preventDefault();
      const touches = getTouches(e);
      if (touches.length >= 2 && pinchStartDist > 0) {
        const [a, b] = touches;
        const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const scale = dist / pinchStartDist;
        const cur = layerRef.current;
        const next = Math.min(0.2, Math.max(0.002, pinchStartSize / scale));
        layerRef.current = { ...cur, sizeDeg: next };
        const overlay = overlayRef.current;
        if (overlay && cur.imageUrl) {
          const bounds = L.latLngBounds(
            [cur.lat - next / 2, cur.lon - (next * aspectRef.current) / 2],
            [cur.lat + next / 2, cur.lon + (next * aspectRef.current) / 2]
          );
          overlay.setBounds(bounds);
        }
      } else if (touches.length === 1 && lastCenter) {
        const c = centerOf(touches);
        const cur = layerRef.current;
        const dLat = c.lat - lastCenter.lat;
        const dLon = c.lng - lastCenter.lng;
        layerRef.current = { ...cur, lat: cur.lat + dLat, lon: cur.lon + dLon };
        lastCenter = c;
        const overlay = overlayRef.current;
        if (overlay && cur.imageUrl) {
          const size = layerRef.current.sizeDeg;
          const bounds = L.latLngBounds(
            [cur.lat - size / 2, cur.lon - (size * aspectRef.current) / 2],
            [cur.lat + size / 2, cur.lon + (size * aspectRef.current) / 2]
          );
          overlay.setBounds(bounds);
        }
      }
    };
    const onEnd = () => {
      lastCenter = null;
      pinchStartDist = 0;
    };

    const setAlign = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      active = detail;
      mapEl.style.touchAction = detail ? 'none' : '';
      if (detail) map.dragging.disable();
      else map.dragging.enable();
    };

    window.addEventListener('oldmap-align', setAlign);
    mapEl.addEventListener('touchstart', onStart, { passive: false });
    mapEl.addEventListener('touchmove', onMove, { passive: false });
    mapEl.addEventListener('touchend', onEnd);
    mapEl.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('oldmap-align', setAlign);
      mapEl.removeEventListener('touchstart', onStart);
      mapEl.removeEventListener('touchmove', onMove);
      mapEl.removeEventListener('touchend', onEnd);
      mapEl.removeEventListener('touchcancel', onEnd);
      map.dragging.enable();
    };
  }, [map]);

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
    library: string;
    dragHint: string;
  };
  onPick: (file: File) => void;
  onPickReadyMade: (ready: OldMapLayer) => void;
  onChange: (next: OldMapLayer) => void;
  onRemove: () => void;
}

export function OldMapPanel({ layer, labels, onPick, onPickReadyMade, onChange, onRemove }: OldMapPanelProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [aligning, setAligning] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setAlign = (on: boolean) => {
    setAligning(on);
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
            <Move className="h-3.5 w-3.5" />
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
                {Math.round((0.02 / layer.sizeDeg) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={1000}
              step={5}
              value={Math.round((0.02 / layer.sizeDeg) * 100)}
              onChange={(e) => {
                const scalePct = Number(e.target.value) / 100;
                onChange({ ...layer, sizeDeg: Math.min(0.2, Math.max(0.002, 0.02 / scalePct)) });
              }}
              className="w-full accent-gold-500"
              aria-label={`${labels.scale}: 10–1000%`}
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
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-xl border border-gold-600/50 bg-ink-800 py-3 text-sm font-bold text-gold-300"
          >
            {labels.upload}
          </button>
          <button
            type="button"
            onClick={() => setShowLibrary((v) => !v)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-2.5 text-xs font-bold text-neutral-200"
          >
            <Layers className="h-4 w-4 text-gold-400" /> {labels.library}
          </button>
          {showLibrary && (
            <div className="grid grid-cols-1 gap-2">
              {READY_MADE_LAYERS.map(({ id, labelKey, layer: ready }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPickReadyMade({ ...ready, lat: 52.2318, lon: 20.9872 })}
                  className="rounded-lg border border-ink-600 bg-ink-700 px-3 py-2.5 text-left text-xs font-bold text-neutral-100"
                >
                  {labelKey}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Car,
  Crosshair,
  Download,
  Layers,
  Landmark,
  MapPin,
  RotateCw,
  Siren,
  Square,
  Trash2,
} from 'lucide-react';
import type { FindItem } from '@/types';
import { FindPhoto } from '@/components/FindPhoto';
import { PrivacyLock, FieldWidget, ProLockIcon } from '@/components/TopBar';
import { useLicense } from '@/lib/useLicense';
import { useSettings } from '@/lib/i18n';
import { getCurrentPosition } from '@/lib/geo';
import { cacheBboxTiles } from '@/lib/tileCache';
import { loadCachedAreas, saveCachedArea, removeCachedArea, type CachedArea } from '@/lib/areas';
import { OldMapOverlay, OldMapPanel, BASE_SIZE_DEG, type OldMapLayer } from '@/components/OldMapOverlay';
import {
  DEMO_ZONES,
  GUGIK_WMS_URL,
  GUGIK_LAYERS,
  GDOS_WMS_URL,
  GDOS_LAYERS,
  WmsLayer,
  useCarPosition,
  useDeviceHeading,
  useGpsHeading,
  useZoneAlerts,
  type LayerStatus,
} from '@/lib/fieldTools';
import { getDistance, getBearing, compassLabel } from '@/lib/geoUtils';

interface MapViewProps {
  finds: FindItem[];
}

const TERRAIN_LAYER_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

function makePin(isGreen: boolean) {
  return L.divIcon({
    className: '',
    html: `<div class="detektor-pin ${isGreen ? 'green' : ''}"><span>${
      isGreen ? '✓' : '•'
    }</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 32],
    popupAnchor: [0, -30],
  });
}

function FlyTo({ target }: { target: { lat: number; lon: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo([target.lat, target.lon], Math.max(map.getZoom(), 14), { duration: 0.8 });
    }
  }, [target, map]);
  return null;
}

function TrackPolyline({ points }: { points: { lat: number; lon: number }[] }) {
  const map = useMap();
  const layerRef = useRef<L.Polyline | null>(null);
  useEffect(() => {
    if (layerRef.current) {
      layerRef.current.remove();
      layerRef.current = null;
    }
    if (points.length >= 2) {
      const line = L.polyline(
        points.map((p) => [p.lat, p.lon] as [number, number]),
        { className: 'gps-track', interactive: false }
      );
      line.addTo(map);
      layerRef.current = line;
    }
    return () => {
      if (layerRef.current) {
        layerRef.current.remove();
        layerRef.current = null;
      }
    };
  }, [points, map]);
  return null;
}

/** Live selection rectangle for the offline download tool. */
function MapCenterTracker({ onCenter }: { onCenter: (c: { lat: number; lng: number }) => void }) {
  const map = useMap();
  useEffect(() => {
    const report = () => onCenter(map.getCenter());
    report();
    map.on('move', report);
    return () => {
      map.off('move', report);
    };
  }, [map, onCenter]);
  return null;
}

function SelectionRectangle({
  bounds,
  onCommit,
  selecting,
}: {
  bounds: L.LatLngBounds | null;
  onCommit: (b: L.LatLngBounds) => void;
  selecting: boolean;
}) {
  const map = useMap();
  const startRef = useRef<L.LatLng | null>(null);
  const rectRef = useRef<L.Rectangle | null>(null);

  useEffect(() => {
    if (!selecting) {
      startRef.current = null;
      return;
    }
    const mapEl = map.getContainer();
    mapEl.style.cursor = 'crosshair';
    map.dragging.disable();
    // prevent page scroll / map gestures while drawing with a finger
    mapEl.style.touchAction = 'none';

    const posFromEvent = (e: MouseEvent | TouchEvent): L.LatLng | null => {
      if ('touches' in e) {
        const t = e.changedTouches[0];
        if (!t) return null;
        return map.mouseEventToLatLng(t as unknown as MouseEvent);
      }
      return map.mouseEventToLatLng(e);
    };

    const drawRect = (a: L.LatLng, b: L.LatLng) => {
      const bounds = L.latLngBounds(a, b);
      if (rectRef.current) {
        rectRef.current.setBounds(bounds);
      } else {
        rectRef.current = L.rectangle(bounds, {
          color: '#d4af37',
          weight: 2,
          dashArray: '6 4',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(map);
      }
    };

    const onDown = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      startRef.current = posFromEvent(e);
    };
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!startRef.current) return;
      e.preventDefault();
      const pt = posFromEvent(e);
      if (pt) drawRect(startRef.current, pt);
    };
    const onUp = (e: MouseEvent | TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;
      const pt = posFromEvent(e);
      if (rectRef.current) {
        rectRef.current.remove();
        rectRef.current = null;
      }
      if (!pt) return;
      const bounds = L.latLngBounds(start, pt);
      if (bounds.getNorth() - bounds.getSouth() > 0.001) onCommit(bounds);
    };

    mapEl.addEventListener('mousedown', onDown);
    mapEl.addEventListener('mousemove', onMove);
    mapEl.addEventListener('mouseup', onUp);
    mapEl.addEventListener('touchstart', onDown, { passive: false });
    mapEl.addEventListener('touchmove', onMove, { passive: false });
    mapEl.addEventListener('touchend', onUp);
    mapEl.addEventListener('touchcancel', onUp);
    return () => {
      mapEl.style.cursor = '';
      mapEl.style.touchAction = '';
      map.dragging.enable();
      mapEl.removeEventListener('mousedown', onDown);
      mapEl.removeEventListener('mousemove', onMove);
      mapEl.removeEventListener('mouseup', onUp);
      mapEl.removeEventListener('touchstart', onDown);
      mapEl.removeEventListener('touchmove', onMove);
      mapEl.removeEventListener('touchend', onUp);
      mapEl.removeEventListener('touchcancel', onUp);
      rectRef.current?.remove();
      rectRef.current = null;
    };
  }, [map, selecting, onCommit]);

  if (!selecting && bounds) {
    return (
      <RectangleStatic
        bounds={bounds}
      />
    );
  }
  return null;
}

function RectangleStatic({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap();
  const layerRef = useRef<L.Rectangle | null>(null);
  useEffect(() => {
    const rect = L.rectangle(bounds, {
      color: '#d4af37',
      weight: 2,
      dashArray: '6 4',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(map);
    layerRef.current = rect;
    return () => {
      rect.remove();
    };
  }, [bounds, map]);
  return null;
}

function LayerStatusDot({ status }: { status: LayerStatus | null }) {
  if (!status) return null;
  const cls =
    status === 'loaded'
      ? 'bg-moss-500'
      : status === 'error'
        ? 'bg-red-500'
        : 'bg-gold-400 animate-pulse-dot';
  return <span className={`h-2 w-2 shrink-0 rounded-full ${cls}`} />;
}

function CarMarker({ lat, lon }: { lat: number; lon: number }) {
  const icon = L.divIcon({
    className: '',
    html: '<div style="font-size:22px">🚗</div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
  return <Marker position={[lat, lon]} icon={icon} />;
}

function MyPositionMarker({ lat, lon }: { lat: number; lon: number }) {
  const icon = L.divIcon({
    className: '',
    html: '<div style="width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 8px rgba(59,130,246,0.7)"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
  return <Marker position={[lat, lon]} icon={icon} />;
}

/** Field compass: arrow pointing to the car, using device orientation or GPS course. */
function CarCompass({
  distance,
  bearing,
  heading,
}: {
  distance: number | null;
  bearing: number | null;
  heading: number | null;
}) {
  const rel = bearing != null && heading != null ? (bearing - heading + 360) % 360 : bearing;
  return (
    <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-4 border-gold-600/60 bg-ink-900 shadow-inner">
      <span className="absolute top-1.5 text-xs font-extrabold text-gold-400">N</span>
      <span className="absolute bottom-1.5 text-xs font-bold text-neutral-500">S</span>
      <span className="absolute left-2 text-xs font-bold text-neutral-500">W</span>
      <span className="absolute right-2 text-xs font-bold text-neutral-500">E</span>
      <div
        className="flex h-full w-full items-center justify-center transition-transform duration-300"
        style={{ transform: `rotate(${rel ?? 0}deg)` }}
      >
        <svg width="90" height="90" viewBox="0 0 100 100" aria-hidden>
          <polygon points="50,8 62,70 50,58 38,70" fill="#d4af37" stroke="#9c7c1f" strokeWidth="1.5" />
        </svg>
      </div>
      <div className="absolute bottom-4 rounded-full bg-ink-950/90 px-3 py-0.5">
        {distance != null ? (
          <span className="font-mono text-sm font-extrabold text-moss-500">
            {distance >= 1000
              ? `${(distance / 1000).toFixed(2)} km`
              : `${Math.round(distance)} m`}
          </span>
        ) : (
          <span className="text-[10px] text-neutral-400">GPS…</span>
        )}
      </div>
    </div>
  );
}

export function MapView({ finds }: MapViewProps) {
  const withCoords = finds.filter((f) => f.lat != null && f.lon != null);
  const center: [number, number] =
    withCoords.length > 0 ? [withCoords[0].lat!, withCoords[0].lon!] : [52.2318, 20.9872];

  const { hasFeature, openPricing } = useLicense();
  const { t } = useSettings();
  const trackAllowed = hasFeature('gpsTrack');
  const cadastralAllowed = hasFeature('cadastral');
  const zonesAllowed = hasFeature('zoneAlerts');
  const oldMapsAllowed = hasFeature('oldMaps');
  const terrainAllowed = hasFeature('terrainView');

  const [viewMode, setViewMode] = useState<'standard' | 'terrain'>('standard');
  const [oldMap, setOldMap] = useState<OldMapLayer | null>(null);
  const [cadastral, setCadastral] = useState(false);
  const [zonesOn, setZonesOn] = useState(false);
  const [zonesWms, setZonesWms] = useState(false);
  const [cadastralStatus, setCadastralStatus] = useState<LayerStatus | null>(null);
  const [zonesStatus, setZonesStatus] = useState<LayerStatus | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState<L.LatLngBounds | null>(null);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [offlineOk, setOfflineOk] = useState(false);
  const [savedAreas, setSavedAreas] = useState<CachedArea[]>(() => loadCachedAreas());
  const [target, setTarget] = useState<{ lat: number; lon: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [trackPoints, setTrackPoints] = useState<{ lat: number; lon: number }[]>([]);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [zoneAlert, setZoneAlert] = useState<string | null>(null);
  const [showCompass, setShowCompass] = useState(false);
  const watchRef = useRef<number | null>(null);
  const mapCenterRef = useRef<{ lat: number; lng: number } | null>(null);

  const { car, save: saveCar, clear: clearCar, myPos } = useCarPosition();
  const { heading: sensorHeading, requestPermission: requestOrientation } = useDeviceHeading();
  const gpsHeading = useGpsHeading(showCompass ? myPos : null);
  const heading = sensorHeading ?? gpsHeading;

  const distanceToCar = car && myPos ? getDistance(myPos, car) : null;
  const bearingToCar = car && myPos ? getBearing(myPos, car) : null;

  useZoneAlerts(DEMO_ZONES, zonesOn && zonesAllowed, (zone) => {
    setZoneAlert(`${t('map.zoneNear')}: ${zone.name}`);
    window.setTimeout(() => setZoneAlert(null), 6000);
  });

  const guardPro = (allowed: boolean, reason: string, fn: () => void) => {
    if (!allowed) {
      openPricing(reason);
      return;
    }
    fn();
  };

  const cycleView = () =>
    guardPro(terrainAllowed, t('map.proRequired'), () =>
      setViewMode((v) => (v === 'standard' ? 'terrain' : 'standard'))
    );

  const toggleCadastral = () =>
    guardPro(cadastralAllowed, t('map.proRequired'), () => setCadastral((v) => !v));

  const toggleZones = () =>
    guardPro(zonesAllowed, t('map.proRequired'), () => {
      setZonesOn((v) => !v);
      setZonesWms((v) => !v);
    });

  const testZoneAlert = () => {
    setZoneAlert(`${t('map.zoneNear')}: ${DEMO_ZONES[0].name}`);
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    window.setTimeout(() => setZoneAlert(null), 6000);
  };

  const toggleTracking = () => {
    if (!trackAllowed) {
      openPricing(t('map.proRequired'));
      return;
    }
    if (tracking) {
      if (watchRef.current != null) {
        navigator.geolocation.clearWatch(watchRef.current);
        watchRef.current = null;
      }
      if (trackPoints.length >= 2) {
        try {
          localStorage.setItem('detektorlog.lastTrack', JSON.stringify(trackPoints));
          setTrackError(null);
          setOfflineMsg(t('map.trackSaved'));
          window.setTimeout(() => setOfflineMsg(null), 5000);
        } catch {
          // storage unavailable
        }
      }
      setTracking(false);
      return;
    }
    setTrackError(null);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) =>
        setTrackPoints((prev) => [...prev, { lat: pos.coords.latitude, lon: pos.coords.longitude }]),
      () => setTrackError('GPS niedostępny.'),
      { enableHighAccuracy: true, maximumAge: 2000 }
    );
    setTracking(true);
  };

  useEffect(() => {
    return () => {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, []);

  const locateMe = async () => {
    setLocating(true);
    setLocateError(null);
    try {
      const pos = await getCurrentPosition();
      setTarget({ lat: pos.lat, lon: pos.lon });
    } catch (e) {
      setLocateError(e instanceof Error ? e.message : 'Błąd lokalizacji.');
    } finally {
      setLocating(false);
    }
  };

  const saveCarHere = async () => {
    try {
      const pos = await getCurrentPosition();
      saveCar({ lat: pos.lat, lon: pos.lon });
    } catch {
      setLocateError(t('map.carGps'));
    }
  };

  const openCompass = async () => {
    setShowCompass(true);
    const ok = await requestOrientation();
    if (!ok && !('ondeviceorientationabsolute' in window)) {
      // will fall back to GPS course
    }
  };

  const downloadOffline = async () => {
    if (!selection) return;
    setOfflineBusy(true);
    setOfflineMsg(null);
    setOfflineOk(false);
    try {
      const south = selection.getSouth();
      const west = selection.getWest();
      const north = selection.getNorth();
      const east = selection.getEast();
      const n = await cacheBboxTiles(
        { south, west, north, east },
        [13, 14, 15],
        ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png']
      );
      saveCachedArea({
        id: `${Date.now().toString(36)}`,
        name: `${new Date().toLocaleDateString()}`,
        south,
        west,
        north,
        east,
      });
      setOfflineMsg(`${t('map.savedOk')} (${n})`);
      setOfflineOk(true);
      setSelection(null);
      setSavedAreas(loadCachedAreas());
    } catch {
      setOfflineMsg(t('map.offlineError'));
    } finally {
      setOfflineBusy(false);
    }
  };

  const handleOldMapPick = (file: File) => {
    if (!oldMapsAllowed) {
      openPricing(t('map.proRequired'));
      return;
    }
    const url = URL.createObjectURL(file);
    // Drop the overlay in the middle of the CURRENT map view (not a fixed point).
    const c = mapCenterRef.current ?? { lat: center[0], lng: center[1] };
    setOldMap({
      imageUrl: url,
      opacity: 0.55,
      lat: c.lat,
      lon: c.lng,
      sizeDeg: BASE_SIZE_DEG,
      aspect: 1.4,
    });
  };

  return (
    <div className="space-y-4 pb-6">
      <PrivacyLock />
      <FieldWidget />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('map.title')}</h1>
        <span className="rounded-full bg-ink-800 px-3 py-1 text-xs font-bold text-gold-400">
          {withCoords.length} {t('map.pins')}
        </span>
      </div>

      {/* Map tool buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={cycleView}
          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] ${
            viewMode !== 'standard'
              ? 'border-gold-500 bg-gold-500/15 text-gold-300'
              : 'border-ink-600 bg-ink-800 text-neutral-100'
          }`}
        >
          <Layers className="h-4 w-4" />
          {viewMode === 'standard' ? t('map.standard') : t('map.terrain')}
          {!terrainAllowed && <ProLockIcon />}
        </button>
        <button
          type="button"
          onClick={toggleTracking}
          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] ${
            tracking
              ? 'border-gold-500 bg-gold-500/15 text-gold-300'
              : 'border-ink-600 bg-ink-800 text-neutral-100'
          }`}
        >
          <RotateCw className={`h-4 w-4 ${tracking ? 'animate-pulse-dot' : ''}`} />
          {tracking ? t('map.tracking') : t('map.track')}
          {!trackAllowed && <ProLockIcon />}
        </button>
        <button
          type="button"
          onClick={toggleCadastral}
          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] ${
            cadastral
              ? 'border-gold-500 bg-gold-500/15 text-gold-300'
              : 'border-ink-600 bg-ink-800 text-neutral-100'
          }`}
        >
          <Landmark className="h-4 w-4" />
          {t('map.cadastral')}
          {!cadastralAllowed && <ProLockIcon />}
        </button>
        <button
          type="button"
          onClick={() => guardPro(true, '', () => setSelecting((v) => !v))}
          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] ${
            selecting
              ? 'border-gold-500 bg-gold-500/15 text-gold-300'
              : 'border-ink-600 bg-ink-800 text-neutral-100'
          }`}
        >
          <Square className={`h-4 w-4 ${selecting ? 'text-gold-400' : ''}`} />
          {selecting ? t('map.offlineCancel') : t('map.offlineStart')}
        </button>
        <button
          type="button"
          onClick={car ? () => { clearCar(); setShowCompass(false); } : saveCarHere}
          className="flex items-center justify-center gap-2 rounded-xl border border-moss-600 bg-moss-600/20 py-2.5 text-sm font-bold text-moss-500 transition active:scale-[0.98]"
        >
          <Car className="h-4 w-4" />
          {car ? t('map.removeCar') : t('map.saveCar')}
        </button>
        <button
          type="button"
          onClick={toggleZones}
          className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] ${
            zonesOn
              ? 'border-red-500/70 bg-red-500/15 text-red-300'
              : 'border-ink-600 bg-ink-800 text-neutral-100'
          }`}
        >
          <Siren className="h-4 w-4" />
          {t('map.zones')}
          {!zonesAllowed && <ProLockIcon />}
        </button>
      </div>

      {zonesOn && zonesAllowed && (
        <button
          type="button"
          onClick={testZoneAlert}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/60 bg-red-500/10 py-2.5 text-sm font-bold text-red-300 transition active:scale-[0.98]"
        >
          <Siren className="h-4 w-4" /> {t('map.zoneTest')}
        </button>
      )}

      {/* Old map overlay panel (PRO+) */}
      <div className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-3 space-y-2">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          {t('map.historical')}
          {!oldMapsAllowed && <ProLockIcon />}
        </p>
        <OldMapPanel
          layer={oldMap}
          labels={{
            overlayOn: t('map.overlayOn'),
            howFit: t('map.howFit'),
            opacity: t('map.opacityLabel'),
            uploadOther: t('map.uploadOther'),
            upload: t('map.upload'),
            fitHelp: t('map.fitHelp'),
            remove: t('col.delete'),
            align: t('map.align'),
            alignOff: t('map.alignOff'),
            scale: t('map.scale'),
            dragHint: t('map.dragHint'),
          }}
          onPick={handleOldMapPick}
          onChange={setOldMap}
          onRemove={() => setOldMap(null)}
        />
      </div>

      {selecting && (
        <p className="rounded-xl border border-gold-600/40 bg-gold-500/10 px-3.5 py-2.5 text-sm text-gold-300">
          {t('map.offlineHint')}
        </p>
      )}
      {selection && !selecting && (
        <button
          type="button"
          onClick={downloadOffline}
          disabled={offlineBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950 disabled:opacity-50"
        >
          <Download className={`h-5 w-5 ${offlineBusy ? 'animate-bounce' : ''}`} />
          {offlineBusy ? t('map.downloading') : t('map.offlineDownload')}
        </button>
      )}
      {offlineMsg && (
        <p
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-sm font-bold ${
            offlineOk
              ? 'border border-moss-500 bg-moss-600/20 text-moss-400'
              : 'border border-gold-600/40 bg-gold-500/10 text-gold-300'
          }`}
        >
          {offlineMsg}
        </p>
      )}
      {savedAreas.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('map.cached')}</p>
          <ul className="space-y-2">
            {savedAreas.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-700/60 px-3 py-2.5"
              >
                <Download className="h-4 w-4 shrink-0 text-moss-400" />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-neutral-100">{a.name}</span>
                <span className="font-mono text-[11px] text-neutral-400">
                  {a.south.toFixed(3)}, {a.west.toFixed(3)} – {a.north.toFixed(3)}, {a.east.toFixed(3)}
                </span>
                <button
                  type="button"
                  aria-label={t('col.delete')}
                  onClick={() => setSavedAreas(removeCachedArea(a.id))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/20 text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {zoneAlert && (
        <p className="rounded-xl border border-red-500/60 bg-red-500/15 px-3.5 py-2.5 text-sm font-bold text-red-300">
          {zoneAlert}
        </p>
      )}
      {cadastral && (
        <p className="flex items-center gap-2 text-[11px] text-neutral-400">
          <LayerStatusDot status={cadastralStatus} />
          {t('map.cadastralNote')}{' '}
          {cadastralStatus === 'loading' && t('map.layerLoading')}
          {cadastralStatus === 'loaded' && t('map.layerLoaded')}
          {cadastralStatus === 'error' && t('map.layerError')}
        </p>
      )}
      {zonesWms && (
        <p className="flex items-center gap-2 text-[11px] text-neutral-400">
          <LayerStatusDot status={zonesStatus} />
          {t('map.zonesNote')}{' '}
          {zonesStatus === 'loading' && t('map.layerLoading')}
          {zonesStatus === 'loaded' && t('map.layerLoaded')}
          {zonesStatus === 'error' && t('map.layerError')}
        </p>
      )}

      {tracking && (
        <p className="rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2 text-sm text-red-300">
          {t('map.trackSavedOnMove')}: {trackPoints.length} {t('map.points')}. {t('map.stopTrack')}
        </p>
      )}
      {trackError && (
        <p className="rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {trackError}
        </p>
      )}

      {/* SOS / car compass card */}
      {car && (
        <div className="rounded-2xl border border-moss-600/50 bg-ink-800/70 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              {t('map.compassTitle')}
            </p>
            <button
              type="button"
              onClick={() => setShowCompass((v) => !v)}
              aria-expanded={showCompass}
              className="rounded-lg border border-ink-600 bg-ink-700 px-2.5 py-1 text-[11px] font-bold text-neutral-200"
            >
              {showCompass ? '▲' : '▼'}
            </button>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={openCompass}
              aria-label={t('map.compassTitle')}
              className="shrink-0"
            >
              <CarCompass distance={distanceToCar} bearing={bearingToCar} heading={heading} />
            </button>
            <div className="min-w-0 space-y-1">
              {myPos && car ? (
                <>
                  <p className="font-mono text-xs text-neutral-300">
                    {myPos.lat.toFixed(5)}, {myPos.lon.toFixed(5)}
                  </p>
                  <p className="font-mono text-xs text-neutral-300">
                    🚗 {car.lat.toFixed(5)}, {car.lon.toFixed(5)}
                  </p>
                  {bearingToCar != null && (
                    <p className="text-sm font-bold text-moss-500">
                      {t('map.bearing')}: {compassLabel(bearingToCar)} ({Math.round(bearingToCar)}°)
                    </p>
                  )}
                  {!sensorHeading && (
                    <p className="text-[10px] leading-snug text-neutral-500">{t('map.compassNoSensor')}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-neutral-400">{t('map.carGps')}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl border border-ink-600">
        <MapContainer center={center} zoom={13} className="h-[55vh] w-full" attributionControl={false}>
          <TileLayer
            key={viewMode}
            url={
              viewMode === 'standard'
                ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                : TERRAIN_LAYER_URL
            }
            attribution={viewMode === 'standard' ? '&copy; OpenStreetMap' : '&copy; OpenTopoMap'}
          />
          {cadastral && (
            <WmsLayer
              url={GUGIK_WMS_URL}
              layers={GUGIK_LAYERS}
              visible={cadastral}
              onStatus={setCadastralStatus}
            />
          )}
          {zonesWms && (
            <WmsLayer
              url={GDOS_WMS_URL}
              layers={GDOS_LAYERS}
              visible={zonesWms}
              onStatus={setZonesStatus}
            />
          )}
          <FlyTo target={target} />
          <TrackPolyline points={trackPoints} />
          <SelectionRectangle
            bounds={selection}
            selecting={selecting}
            onCommit={(b) => setSelection(b)}
          />
          <MapCenterTracker onCenter={(c) => (mapCenterRef.current = c)} />
          {car && <CarMarker lat={car.lat} lon={car.lon} />}
          {myPos && <MyPositionMarker lat={myPos.lat} lon={myPos.lon} />}
          {withCoords.map((f) => (
            <Marker
              key={f.id}
              position={[f.lat!, f.lon!]}
              icon={makePin(f.category === 'Moneta' || f.category === 'Biżuteria')}
            >
              <Popup>
                <div className="space-y-2">
                  <FindPhoto
                    findId={f.id}
                    photoId={f.photoId}
                    className="h-24 w-full rounded-lg object-cover"
                  />
                  <p className="text-sm font-bold text-ink-950">{f.name}</p>
                  <p className="text-xs text-neutral-600">VDI {f.vdi}</p>
                </div>
              </Popup>
            </Marker>
          ))}
          {oldMap && <OldMapOverlay layer={oldMap} onChange={setOldMap} />}
        </MapContainer>

        <button
          type="button"
          onClick={locateMe}
          disabled={locating}
          className="absolute right-3 top-3 z-[500] flex items-center gap-2 rounded-xl bg-ink-950/90 px-3.5 py-2.5 text-sm font-extrabold text-gold-400 shadow-lg backdrop-blur transition active:scale-95 disabled:opacity-50"
        >
          <Crosshair className={`h-5 w-5 ${locating ? 'animate-spin' : ''}`} />
          {locating ? t('map.locating') : t('map.center')}
        </button>
      </div>

      {locateError && (
        <p className="rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {locateError}
        </p>
      )}

      {withCoords.length > 0 && (
        <ul className="space-y-2">
          {withCoords.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-3 rounded-xl border border-ink-600/60 bg-ink-800/70 px-3.5 py-2.5"
            >
              <MapPin className="h-4 w-4 shrink-0 text-gold-400" />
              <span className="min-w-0 flex-1 truncate font-semibold text-neutral-100">{f.name}</span>
              <span className="font-mono text-xs text-neutral-400">
                {f.lat!.toFixed(4)}, {f.lon!.toFixed(4)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {zonesOn && <p className="text-[11px] text-neutral-500">{t('map.testZones')}</p>}
    </div>
  );
}

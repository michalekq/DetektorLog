import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Car,
  ChevronDown,
  ChevronLeft,
  Crosshair,
  Download,
  Layers,
  Landmark,
  Mountain,
  Siren,
  Square,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { FindItem } from '@/types';
import { FindPhoto } from '@/components/FindPhoto';
import { ProLockIcon } from '@/components/TopBar';
import { useLicense } from '@/lib/useLicense';
import { useSettings } from '@/lib/i18n';
import { getCurrentPosition } from '@/lib/geo';
import { cacheBboxTiles } from '@/lib/tileCache';
import { loadCachedAreas, saveCachedArea, removeCachedArea, type CachedArea } from '@/lib/areas';
import { OldMapOverlay, OldMapPanel, BASE_SIZE_DEG, type OldMapLayer } from '@/components/OldMapOverlay';
import {
  GUGIK_WMS_URL,
  GUGIK_LAYERS,
  GDOS_WMS_URL,
  GDOS_LAYERS,
  LIDAR_WMS_URL,
  LIDAR_LAYERS,
  WmsLayer,
  useCarPosition,
  useDeviceHeading,
  useGpsHeading,
  useZoneAlerts,
  useOverpassZones,
  type LayerStatus,
  type RestrictedZone,
} from '@/lib/fieldTools';
import { getDistance, getBearing } from '@/lib/geoUtils';

interface MapViewProps {
  finds: FindItem[];
}

const OSM_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TERRAIN_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** Frosted dark-glass treatment shared by all floating map controls. */
const GLASS = 'bg-black/65 backdrop-blur-md border-amber-500/40';

/** Clickable red restricted-zone circles with a dot marker. */
function ZoneMarkers({ zones, onPick }: { zones: RestrictedZone[]; onPick: (z: RestrictedZone) => void }) {
  const map = useMap();
  useEffect(() => {
    const group = L.layerGroup().addTo(map);
    for (const z of zones) {
      const pick = () => onPick(z);
      const circle = L.circle([z.lat, z.lon], {
        radius: z.radiusM,
        color: '#ef4444',
        weight: 2,
        dashArray: '6 5',
        fillColor: '#ef4444',
        fillOpacity: 0.08,
      });
      const dot = L.circleMarker([z.lat, z.lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: '#ef4444',
        fillOpacity: 1,
      });
      dot.bindTooltip(z.name, { direction: 'top', className: 'detektor-tooltip' });
      circle.on('click', pick);
      dot.on('click', pick);
      group.addLayer(circle);
      group.addLayer(dot);
    }
    return () => {
      group.remove();
    };
  }, [map, zones, onPick]);
  return null;
}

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
    if (points.length >= 2) L.polyline(points.map((p) => [p.lat, p.lon] as [number, number]), { className: 'gps-track', interactive: false }).addTo(map);
    return () => {
      layerRef.current?.remove();
      layerRef.current = null;
    };
  }, [points, map]);
  return null;
}

function MapCenterTracker({ onCenter, onMoveEnd }: { onCenter: (c: { lat: number; lng: number }) => void; onMoveEnd: (c: { lat: number; lng: number }) => void }) {
  const map = useMap();
  useEffect(() => {
    const report = () => onCenter(map.getCenter());
    const reportEnd = () => onMoveEnd(map.getCenter());
    report();
    map.on('move', report);
    map.on('moveend', reportEnd);
    return () => {
      map.off('move', report);
      map.off('moveend', reportEnd);
    };
  }, [map, onCenter, onMoveEnd]);
  return null;
}

function SelectionRectangle({ bounds, onCommit, selecting }: { bounds: L.LatLngBounds | null; onCommit: (b: L.LatLngBounds) => void; selecting: boolean }) {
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
    return <RectangleStatic bounds={bounds} />;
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
    html: '<div style="position:relative;width:24px;height:24px"><div style="position:absolute;inset:0;border-radius:50%;background:rgba(59,130,246,0.45);animation:pulse-ring 1.6s ease-out infinite"></div><div style="position:absolute;inset:5px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 10px rgba(59,130,246,0.9)"></div></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
  return <Marker position={[lat, lon]} icon={icon} zIndexOffset={1000} />;
}

/** Small round gold compass disc for the top HUD (points to the car). */
function HudCompass({
  distance,
  bearing,
  heading,
  label,
}: {
  distance: number | null;
  bearing: number | null;
  heading: number | null;
  label: string;
}) {
  const rel = bearing != null && heading != null ? (bearing - heading + 360) % 360 : bearing;
  return (
    <div
      className="flex items-center gap-2 rounded-full border border-gold-500/60 bg-ink-900/95 py-1 pl-1 pr-3 shadow-lg shadow-black/40 backdrop-blur"
    >
      <div className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-gold-500/70 bg-gradient-to-b from-ink-800 to-ink-950">
        <span className="absolute top-0.5 text-[8px] font-black leading-none text-gold-400">N</span>
        <div className="flex h-full w-full items-center justify-center transition-transform duration-300" style={{ transform: `rotate(${rel ?? 0}deg)` }}>
          <svg width="20" height="20" viewBox="0 0 100 100" aria-hidden>
            <polygon points="50,8 62,70 50,58 38,70" fill="#d4af37" stroke="#9c7c1f" strokeWidth="2" />
          </svg>
        </div>
      </div>
      <span className="whitespace-nowrap font-mono text-xs font-extrabold text-moss-500">
        {distance != null
          ? `${label} ${distance >= 1000 ? `${(distance / 1000).toFixed(2)} km` : `${Math.round(distance)} m`}`
          : 'GPS…'}
      </span>
    </div>
  );
}

/** Reusable floating panel card for the right-side action popovers. */
function ActionPanel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="w-60 space-y-2.5 rounded-2xl border border-gold-600/50 bg-ink-900/95 p-3 shadow-2xl shadow-black/60 backdrop-blur animate-fade-up">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-gold-400">{title}</span>
        <button type="button" onClick={onClose} aria-label="close" className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-700 text-neutral-300">
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>
      {children}
    </div>
  );
}

export function MapView({ finds }: MapViewProps) {
  const withCoords = finds.filter((f) => f.lat != null && f.lon != null);
  const center: [number, number] =
    withCoords.length > 0 ? [withCoords[0].lat!, withCoords[0].lon!] : [52.2318, 20.9872];

  const { hasFeature, openPricing } = useLicense();
  const { t, lang } = useSettings();
  const trackAllowed = hasFeature('gpsTrack');
  const cadastralAllowed = hasFeature('cadastral');
  const zonesAllowed = hasFeature('zoneAlerts');
  const oldMapsAllowed = hasFeature('oldMaps');
  const lidarAllowed = hasFeature('lidar');
  const terrainAllowed = hasFeature('terrainView');

  const [viewMode, setViewMode] = useState<'standard' | 'terrain' | 'satellite'>('standard');
  const [oldMap, setOldMap] = useState<OldMapLayer | null>(null);
  const [cadastral, setCadastral] = useState(false);
  const [lidarOn, setLidarOn] = useState(false);
  const [lidarOpacity, setLidarOpacity] = useState(0.75);
  const [lidarStatus, setLidarStatus] = useState<LayerStatus | null>(null);
  const [tilt3d, setTilt3d] = useState(false);
  const [sheetZone, setSheetZone] = useState<RestrictedZone | null>(null);
  const [mutedZones, setMutedZones] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('detektorlog.mutedZones') ?? '[]') as string[];
    } catch {
      return [];
    }
  });
  const [zonesOn, setZonesOn] = useState(false);
  const [zonesWms, setZonesWms] = useState(false);
  const [cadastralOpacity, setCadastralOpacity] = useState(0.8);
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
  const [aligning, setAligning] = useState(false);
  const alignBaseRef = useRef({ lat: 0, lon: 0 });
  const alignStepDeg = 0.002; // one slider step ~ 220 m in latitude
  useEffect(() => {
    if (aligning && oldMap) alignBaseRef.current = { lat: oldMap.lat, lon: oldMap.lon };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aligning]);
  const [openPanel, setOpenPanel] = useState<'offline' | 'historical' | 'layers' | 'zones' | 'car' | null>(null);
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [hud, setHud] = useState<{ place: string; alt: number } | null>(null);
  const watchRef = useRef<number | null>(null);
  const mapCenterRef = useRef<{ lat: number; lng: number } | null>(null);

  const { car, save: saveCar, clear: clearCar, myPos } = useCarPosition();
  const { heading: sensorHeading, requestPermission: requestOrientation } = useDeviceHeading();
  const gpsHeading = useGpsHeading(car ? myPos : null);
  const heading = sensorHeading ?? gpsHeading;

  const [viewCenter, setViewCenter] = useState<{ lat: number; lon: number } | null>(null);
  const [gpsPos, setGpsPos] = useState<{ lat: number; lon: number } | null>(null);
  const { zones: overpassZones, status: zonesFetchStatus } = useOverpassZones(viewCenter);

  const livePos = gpsPos ?? myPos;

  const distanceToCar = car && livePos ? getDistance(livePos, car) : null;
  const bearingToCar = car && livePos ? getBearing(livePos, car) : null;

  const activeZones = useMemo(
    () => overpassZones.filter((z) => !mutedZones.includes(`${z.lat},${z.lon}`)),
    [overpassZones, mutedZones]
  );

  const toggleZoneMute = (name: string) =>
    setMutedZones((prev) => {
      const next = prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name];
      try {
        localStorage.setItem('detektorlog.mutedZones', JSON.stringify(next));
      } catch {
        // storage unavailable
      }
      return next;
    });

  useZoneAlerts(activeZones, zonesOn && zonesAllowed, (zone) => {
    setZoneAlert(`${t('map.zoneNear')}: ${zone.name}`);
    window.setTimeout(() => setZoneAlert(null), 6000);
  });

  // Proximity warning when the GPS position is within 200 m of any active zone.
  const nearZone = useMemo(() => {
    if (!livePos) return null;
    for (const z of activeZones) {
      if (getDistance(livePos, z) < 200) return z;
    }
    return null;
  }, [livePos, activeZones]);

  const guardPro = (allowed: boolean, reason: string, fn: () => void) => {
    if (!allowed) {
      openPricing(reason);
      return;
    }
    fn();
  };

  const toggleCadastral = () =>
    guardPro(cadastralAllowed, t('map.proRequired'), () => setCadastral((v) => !v));

  const toggleLidar = () =>
    guardPro(lidarAllowed, t('map.lidarHint'), () => setLidarOn((v) => !v));

  const toggleZones = () =>
    guardPro(zonesAllowed, t('map.proRequired'), () => {
      setZonesOn((v) => !v);
      setZonesWms((v) => !v);
    });

  const testZoneAlert = () => {
    setZoneAlert(`${t('map.zoneNear')}: ${activeZones[0]?.name ?? '—'}`);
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
    if (livePos) {
      setTarget({ lat: livePos.lat, lon: livePos.lon });
      return;
    }
    setLocating(true);
    setLocateError(null);
    try {
      const pos = await getCurrentPosition();
      setTarget({ lat: pos.lat, lon: pos.lon });
      setGpsPos({ lat: pos.lat, lon: pos.lon });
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
    await requestOrientation();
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

  // Live GPS position marker, updated on the move (independent of car tracking).
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    const watch = navigator.geolocation.watchPosition(
      (pos) => setGpsPos({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  // HUD: reverse-geocode GPS position + altitude
  useEffect(() => {
    let alive = true;
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const alt = pos.coords.altitude;
        const fallback = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=14&accept-language=${lang}`
          );
          const data = (await res.json()) as {
            address?: { city?: string; town?: string; village?: string; county?: string; country_code?: string };
          };
          const a = data.address ?? {};
          const place = a.city ?? a.town ?? a.village ?? a.county ?? '';
          const cc = (a.country_code ?? '').toUpperCase();
          if (!alive) return;
          setHud({
            place: place ? `${place}${cc ? `, ${cc}` : ''}` : fallback,
            alt: alt != null ? Math.round(alt) : 0,
          });
        } catch {
          if (alive) setHud({ place: fallback, alt: alt != null ? Math.round(alt) : 0 });
        }
      },
      () => undefined,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
    return () => {
      alive = false;
    };
  }, [lang]);

  const trackDistance = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < trackPoints.length; i++) {
      sum += getDistance(trackPoints[i - 1], trackPoints[i]);
    }
    return sum;
  }, [trackPoints]);

  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!tracking) return;
    setElapsed(0);
    const startedAt = Date.now();
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [tracking]);

  const fmtTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const panelTitles: Record<Exclude<typeof openPanel, null>, string> = {
    offline: t('map.actionOffline'),
    historical: t('map.actionHistorical'),
    layers: t('map.actionLayers'),
    zones: t('map.actionZones'),
    car: t('map.actionCar'),
  };

  const actions: { id: Exclude<typeof openPanel, null>; icon: React.ReactNode; label: string; active?: boolean; highlight?: boolean }[] = [
    { id: 'offline', icon: <Download className="h-5 w-5" />, label: t('map.actionOffline'), active: selecting || offlineBusy },
    { id: 'historical', icon: <Landmark className="h-5 w-5" />, label: t('map.actionHistorical'), active: oldMap != null },
    { id: 'layers', icon: <Layers className="h-5 w-5" />, label: t('map.actionLayers'), active: viewMode !== 'standard' || cadastral },
    { id: 'zones', icon: <Siren className="h-5 w-5" />, label: t('map.actionZones'), active: zonesOn, highlight: zonesOn },
    { id: 'car', icon: <Car className="h-5 w-5" />, label: t('map.actionCar'), active: car != null },
  ];

  return (
    <div className="relative -mx-4 -mb-24 h-[calc(100dvh-48px)] overflow-hidden">
      {/* Full-screen map */}
      <div
        className="absolute inset-0 z-0 h-full w-full"
        style={
          tilt3d
            ? { perspective: '900px', transform: 'rotateX(30deg) scale(1.35)', transformOrigin: '50% 80%', willChange: 'transform', transition: 'transform 500ms ease' }
            : { transform: 'none', perspective: 'none', willChange: 'auto', transition: 'none' }
        }
      >
      <MapContainer center={center} zoom={13} className="absolute inset-0 h-full w-full" attributionControl={false}>
        <TileLayer
          key={viewMode}
          url={viewMode === 'standard' ? OSM_URL : viewMode === 'satellite' ? SAT_URL : TERRAIN_URL}
          attribution={viewMode === 'standard' ? '&copy; OpenStreetMap' : viewMode === 'satellite' ? 'Esri World Imagery' : '&copy; OpenTopoMap'}
        />
        {lidarOn && (
          <WmsLayer url={LIDAR_WMS_URL} layers={LIDAR_LAYERS} visible={lidarOn} opacity={lidarOpacity} onStatus={setLidarStatus} />
        )}
        {cadastral && (
          <WmsLayer url={GUGIK_WMS_URL} layers={GUGIK_LAYERS} visible={cadastral} opacity={cadastralOpacity} onStatus={setCadastralStatus} />
        )}
        {zonesWms && (
          <WmsLayer url={GDOS_WMS_URL} layers={GDOS_LAYERS} visible={zonesWms} opacity={0.8} onStatus={setZonesStatus} />
        )}
        <FlyTo target={target} />
        <TrackPolyline points={trackPoints} />
        <SelectionRectangle bounds={selection} selecting={selecting} onCommit={(b) => setSelection(b)} />
        <MapCenterTracker
          onCenter={(c) => (mapCenterRef.current = c)}
          onMoveEnd={(c) => setViewCenter({ lat: c.lat, lon: c.lng })}
        />
        <ZoneMarkers zones={activeZones} onPick={setSheetZone} />
        {car && <CarMarker lat={car.lat} lon={car.lon} />}
        {livePos && <MyPositionMarker lat={livePos.lat} lon={livePos.lon} />}
        {withCoords.map((f) => (
          <Marker key={f.id} position={[f.lat!, f.lon!]} icon={makePin(f.category === 'Moneta' || f.category === 'Biżuteria')}>
            <Popup>
              <div className="space-y-2">
                <FindPhoto findId={f.id} photoId={f.photoId} className="h-24 w-full rounded-lg object-cover" />
                <p className="text-sm font-bold text-ink-950">{f.name}</p>
                <p className="text-xs text-neutral-600">VDI {f.vdi}</p>
              </div>
            </Popup>
          </Marker>
        ))}
        {oldMap && <OldMapOverlay layer={oldMap} onChange={setOldMap} />}
      </MapContainer>
      </div>

      {/* Left glass column: active-layer opacity + 2D/3D toggle */}
      <div className="absolute left-3 top-1/2 z-[600] flex -translate-y-1/2 flex-col items-center gap-2">
        {(() => {
          const active = oldMap ? 'old' : lidarOn ? 'lidar' : cadastral ? 'cadastral' : null;
          const opacity = active === 'old' ? oldMap!.opacity : active === 'lidar' ? lidarOpacity : cadastralOpacity;
          const setOpacity = (v: number) => {
            if (active === 'old') setOldMap({ ...oldMap!, opacity: v });
            else if (active === 'lidar') setLidarOpacity(v);
            else setCadastralOpacity(v);
          };
          return (
            <>
              {active && (
                <div className={`flex flex-col items-center gap-1.5 rounded-full border ${GLASS} px-1.5 py-3 shadow-lg shadow-black/50`}>
                  <span className="text-[8px] font-black uppercase tracking-wider text-gold-400 [writing-mode:vertical-rl]">{t('map.opacityLabel')}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(opacity * 100)}
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    className="h-28 w-8 accent-gold-500 [appearance:textfield] [-webkit-appearance:slider-vertical]"
                    aria-label={t('map.opacityActive')}
                    style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                  />
                </div>
              )}
            </>
          );
        })()}
        <button
          type="button"
          onClick={() => setTilt3d((v) => !v)}
          aria-label={t('map.viewMode')}
          className={`flex h-11 w-11 items-center justify-center rounded-full border text-[10px] font-black tracking-wide shadow-lg shadow-black/50 transition active:scale-95 ${
            tilt3d ? 'border-gold-500 bg-gold-500/25 text-gold-300' : `${GLASS} text-neutral-200`
          }`}
        >
          {tilt3d ? '3D' : '2D'}
        </button>
      </div>

      {/* Floating top HUD: place + altitude + car compass */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex items-start justify-between gap-2 p-3 pt-[52px]">
        <div className={`pointer-events-auto flex items-center gap-2 rounded-full border ${GLASS} px-3.5 py-2 shadow-lg shadow-black/50`}>
          <Mountain className="h-4 w-4 shrink-0 text-gold-400" />
          {hud ? (
            <span className="whitespace-nowrap text-xs font-extrabold text-neutral-50">
              {hud.place} • {hud.alt} m
            </span>
          ) : (
            <span className="whitespace-nowrap text-xs font-semibold text-neutral-400">{t('map.hudLoading')}</span>
          )}
        </div>
        {car && (
          <button type="button" onClick={openCompass} className="pointer-events-auto">
            <HudCompass distance={distanceToCar} bearing={bearingToCar} heading={heading} label={t('map.toCar')} />
            </button>
        )}
      </div>

      {/* Right floating action bar */}
      <div className="absolute right-3 top-1/2 z-[600] flex -translate-y-1/2 flex-col items-end gap-2">
        {!barCollapsed && (
          <div className="flex flex-col gap-2">
            {actions.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setOpenPanel(openPanel === a.id ? null : a.id)}
                className={`group flex flex-col items-center gap-0.5 rounded-full border-2 py-2 transition active:scale-95 ${
                  a.highlight
                    ? 'border-red-500/80 bg-red-950/90 text-red-300'
                    : a.active
                      ? 'border-gold-500 bg-gold-500/20 text-gold-300'
                      : `border-2 ${GLASS} text-neutral-200`
                } shadow-lg shadow-black/50`}
              >
                <span className="flex h-9 w-9 items-center justify-center">{a.icon}</span>
                <span className="px-1 text-[9px] font-extrabold uppercase tracking-wide">{a.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={locateMe}
              disabled={locating}
              aria-label={t('map.actionTarget')}
              className="flex flex-col items-center gap-0.5 rounded-full border-2 border-gold-400 bg-gradient-to-b from-gold-500 to-gold-600 py-2 text-ink-950 shadow-lg shadow-gold-500/30 backdrop-blur transition active:scale-95"
            >
              <span className="flex h-9 w-9 items-center justify-center">
                <Crosshair className={`h-5 w-5 ${locating ? 'animate-spin' : ''}`} />
              </span>
              <span className="px-1 text-[9px] font-black uppercase tracking-wide">{t('map.actionTarget')}</span>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setBarCollapsed((v) => !v)}
          aria-label={barCollapsed ? t('map.actionsShow') : t('map.actionsHide')}
              className={`flex h-8 w-8 items-center justify-center rounded-full border ${GLASS} text-gold-400 shadow-lg transition active:scale-95`}
        >
          {barCollapsed ? <ChevronDown className="h-4 w-4 -rotate-90" /> : <ChevronDown className="h-4 w-4 rotate-90" />}
        </button>
      </div>

      {/* Compact align bar (replaces the big panel during old-map alignment) */}
      {aligning && oldMap && (
        <div className="absolute inset-x-3 bottom-[92px] z-[630]">
          <div className={`rounded-2xl border ${GLASS} p-3 shadow-xl shadow-black/60`}>
            <div className="flex items-center gap-3">
              <label className="flex-1">
                <span className="text-[9px] font-black uppercase tracking-wide text-gold-400">{t('map.scale')}</span>
                <input
                  type="range"
                  min={-10}
                  max={1000}
                  step={5}
                  value={Math.min(1000, Math.max(-10, Math.round((oldMap.sizeDeg / BASE_SIZE_DEG - 1) * 100)))}
                  onChange={(e) => {
                    const scale = Number(e.target.value);
                    setOldMap({ ...oldMap, sizeDeg: BASE_SIZE_DEG * (1 + scale / 100) });
                  }}
                  className="w-full accent-gold-500"
                  aria-label={t('map.scale')}
                />
              </label>
              <label className="flex-1">
                <span className="text-[9px] font-black uppercase tracking-wide text-gold-400">{t('map.opacityLabel')}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(oldMap.opacity * 100)}
                  onChange={(e) => setOldMap({ ...oldMap, opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-gold-500"
                  aria-label={t('map.opacityLabel')}
                />
              </label>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <label className="flex-1">
                <span className="text-[9px] font-black uppercase tracking-wide text-gold-400">{t('map.posH')}</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={Math.round((oldMap.lon - alignBaseRef.current.lon) / alignStepDeg)}
                  onChange={(e) => setOldMap({ ...oldMap, lon: alignBaseRef.current.lon + Number(e.target.value) * alignStepDeg })}
                  className="w-full accent-gold-500"
                  aria-label={t('map.posH')}
                />
              </label>
              <label className="flex-1">
                <span className="text-[9px] font-black uppercase tracking-wide text-gold-400">{t('map.posV')}</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={Math.round((oldMap.lat - alignBaseRef.current.lat) / alignStepDeg)}
                  onChange={(e) => setOldMap({ ...oldMap, lat: alignBaseRef.current.lat + Number(e.target.value) * alignStepDeg })}
                  className="w-full accent-gold-500"
                  aria-label={t('map.posV')}
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => setAligning(false)}
              className="mt-2 w-full rounded-lg border border-gold-500 bg-gold-500/20 py-2 text-[11px] font-extrabold text-gold-300 transition active:scale-95"
            >
              {t('map.alignOff')}
            </button>
          </div>
        </div>
      )}

      {/* Action popovers (left of the bar) */}
      {openPanel && !aligning && (
        <div className="absolute right-[76px] top-1/2 z-[610] -translate-y-1/2">
          <ActionPanel title={panelTitles[openPanel]} onClose={() => setOpenPanel(null)}>
            {openPanel === 'offline' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSelecting((v) => !v)}
                  className={`w-full rounded-xl border py-2.5 text-xs font-extrabold transition active:scale-[0.98] ${
                    selecting
                      ? 'border-gold-500 bg-gold-500/15 text-gold-300'
                      : 'border-ink-600 bg-ink-800 text-neutral-100'
                  }`}
                >
                  {selecting ? t('map.offlineCancel') : t('map.offlineStart')}
                </button>
                {selecting && <p className="text-[11px] leading-snug text-neutral-400">{t('map.offlineHint')}</p>}
                {selection && !selecting && (
                  <button
                    type="button"
                    onClick={downloadOffline}
                    disabled={offlineBusy}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-xs font-extrabold text-ink-950 disabled:opacity-50"
                  >
                    <Download className={`h-4 w-4 ${offlineBusy ? 'animate-bounce' : ''}`} />
                    {offlineBusy ? t('map.downloading') : t('map.offlineDownload')}
                  </button>
                )}
                {offlineMsg && (
                  <p role="status" className={`rounded-lg px-2.5 py-2 text-[11px] font-bold ${offlineOk ? 'border border-moss-500 bg-moss-600/20 text-moss-400' : 'border border-gold-600/40 bg-gold-500/10 text-gold-300'}`}>
                    {offlineMsg}
                    </p>
                )}
                {savedAreas.length > 0 && (
                  <div className="max-h-44 space-y-1.5 overflow-y-auto">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">{t('map.cached')}</p>
                    {savedAreas.map((a) => (
                      <div key={a.id} className="flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-2.5 py-2">
                        <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-neutral-100">{a.name}</span>
                        <button type="button" aria-label={t('col.delete')} onClick={() => setSavedAreas(removeCachedArea(a.id))} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-red-500/20 text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {openPanel === 'historical' && (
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
                onRemove={() => { setOldMap(null); setAligning(false); }}
                aligning={aligning}
                onAlignChange={setAligning}
              />
            )}
            {openPanel === 'layers' && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold text-neutral-200">{t('map.layerBase')}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['standard', t('map.standard')],
                      ['satellite', t('map.layerSatellite')],
                      ['terrain', t('map.terrain')],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        if (mode !== 'standard' && !terrainAllowed) {
                          openPricing(t('map.proRequired'));
                          return;
                        }
                        setViewMode(mode);
                      }}
                      className={`rounded-lg border py-2 text-[10px] font-extrabold transition active:scale-95 ${
                        viewMode === mode ? 'border-gold-500 bg-gold-500/15 text-gold-300' : 'border-ink-600 bg-ink-800 text-neutral-200'
                      }`}
                    >
                      {label}
                      {mode !== 'standard' && !terrainAllowed && <ProLockIcon className="ml-1" />}
                    </button>
                  ))}
                </div>
                <label className="block">
                  <div className="mb-1 flex items-baseline justify-between">
                    <span className="text-[11px] font-medium text-neutral-300">{t('map.layerLidar')}</span>
                    {!lidarAllowed && <ProLockIcon />}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleLidar}
                      className={`flex-1 rounded-lg border py-2 text-[11px] font-extrabold transition active:scale-95 ${lidarOn ? 'border-gold-500 bg-gold-500/15 text-gold-300' : 'border-ink-600 bg-ink-800 text-neutral-200'}`}
                    >
                      {lidarOn ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </label>
                {lidarOn && lidarAllowed && (
                  <p className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                    <LayerStatusDot status={lidarStatus} />
                    {t('map.lidarNote')}
                  </p>
                )}
                <label className="block">
                  <div className="mb-1 flex items-baseline justify-between">
                    <span className="text-[11px] font-medium text-neutral-300">{t('map.cadastral')}</span>
                    {!cadastralAllowed && <ProLockIcon />}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleCadastral}
                      className={`flex-1 rounded-lg border py-2 text-[11px] font-extrabold transition active:scale-95 ${cadastral ? 'border-gold-500 bg-gold-500/15 text-gold-300' : 'border-ink-600 bg-ink-800 text-neutral-200'}`}
                    >
                      {cadastral ? 'ON' : 'OFF'}
                    </button>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={Math.round(cadastralOpacity * 100)}
                      onChange={(e) => setCadastralOpacity(Number(e.target.value) / 100)}
                      className="w-24 accent-gold-500"
                      aria-label={t('map.opacityLabel')}
                    />
                  </div>
                </label>
                {cadastral && (
                  <p className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                    <LayerStatusDot status={cadastralStatus} />
                    {t('map.cadastralNote')}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleZones}
                    className={`flex-1 rounded-lg border py-2 text-[11px] font-extrabold transition active:scale-95 ${zonesOn ? 'border-red-500/70 bg-red-500/15 text-red-300' : 'border-ink-600 bg-ink-800 text-neutral-200'}`}
                  >
                    {t('map.actionZones')}: {zonesOn ? 'ON' : 'OFF'}
                    {!zonesAllowed && <ProLockIcon className="ml-1" />}
                  </button>
                </div>
                {zonesOn && zonesAllowed && (
                  <button
                    type="button"
                    onClick={testZoneAlert}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/60 bg-red-500/10 py-2 text-[11px] font-bold text-red-300 transition active:scale-95"
                  >
                    <Siren className="h-3.5 w-3.5" /> {t('map.zoneTestHint')}
                  </button>
                )}
              </div>
            )}
            {openPanel === 'zones' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={toggleZones}
                  className={`w-full rounded-xl border py-2.5 text-xs font-extrabold transition active:scale-[0.98] ${zonesOn ? 'border-red-500/70 bg-red-500/15 text-red-300' : 'border-ink-600 bg-ink-800 text-neutral-100'}`}
                >
                  {t('map.zones')}: {zonesOn ? 'ON' : 'OFF'}
                  {!zonesAllowed && <ProLockIcon className="ml-1" />}
                </button>
                {zonesOn && zonesAllowed && (
                  <>
                    <p className="text-[11px] leading-snug text-neutral-400">{t('map.zonesNote')}</p>
                    <button type="button" onClick={testZoneAlert} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/60 bg-red-500/10 py-2 text-[11px] font-bold text-red-300 transition active:scale-95">
                      <Siren className="h-3.5 w-3.5" /> {t('map.zoneTestHint')}
                    </button>
                  </>
                )}
              </div>
            )}
            {openPanel === 'car' && (
              <div className="space-y-2.5">
                {car ? (
                  <>
                    <div className="rounded-lg border border-moss-600/50 bg-moss-600/10 px-3 py-2.5">
                      <p className="font-mono text-[11px] text-neutral-200">{car.lat.toFixed(5)}, {car.lon.toFixed(5)}</p>
                      {distanceToCar != null && (
                        <p className="mt-0.5 font-mono text-[11px] font-extrabold text-moss-500">
                          {t('map.toCar')}: {distanceToCar >= 1000 ? `${(distanceToCar / 1000).toFixed(2)} km` : `${Math.round(distanceToCar)} m`}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => { clearCar(); setOpenPanel(null); }}
                      className="w-full rounded-xl border border-red-500/60 bg-red-500/10 py-2.5 text-xs font-extrabold text-red-300 transition active:scale-[0.98]"
                    >
                      {t('map.removeCar')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void saveCarHere()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-xs font-extrabold text-ink-950 transition active:scale-[0.98]"
                  >
                    <Car className="h-4 w-4" /> {t('map.saveCar')}
                  </button>
                )}
                {!sensorHeading && car && <p className="text-[10px] leading-snug text-neutral-500">{t('map.compassNoSensor')}</p>}
              </div>
            )}
          </ActionPanel>
        </div>
      )}

      {/* Zone alert toast + proximity warning banner */}
      {(zoneAlert || nearZone) && (
        <div className="absolute inset-x-3 top-[110px] z-[620] rounded-xl border border-red-500/60 bg-red-500/20 px-3.5 py-2.5 text-sm font-bold text-red-200 backdrop-blur">
          {zoneAlert ?? `${t('map.zoneNear')}: ${nearZone!.name}`}
        </div>
      )}

      {/* Zone detail bottom sheet */}
      {sheetZone && (() => {
        const ref = myPos ?? (mapCenterRef.current ? { lat: mapCenterRef.current.lat, lon: mapCenterRef.current.lng } : null);
        const dist = ref ? getDistance(ref, sheetZone) : null;
        return (
        <div className="fixed inset-x-0 bottom-0 z-[920] mx-auto max-w-md px-3 pb-24">
          <div className="animate-fade-up rounded-2xl border-2 border-gold-500/60 bg-ink-900/80 p-4 shadow-2xl shadow-black/70 backdrop-blur-md">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                  {t('zone.forbidden')}
                </span>
                <span className="rounded-full border border-gold-500/70 bg-gold-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-gold-300">
                  {t(`zone.type.${sheetZone.type}`)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSheetZone(null)}
                aria-label={t('col.close')}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${GLASS} text-neutral-200`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2.5 text-base font-extrabold text-neutral-50">{sheetZone.name}</h3>
            <p className="text-xs font-semibold text-neutral-400">
              {t(`zone.type.${sheetZone.type}`)}
              {dist != null && (
                <span className="ml-2 font-mono text-gold-400">
                  {dist >= 1000 ? `${(dist / 1000).toFixed(2)} km` : `${Math.round(dist)} m`}
                </span>
              )}
            </p>

            <div className="mt-2.5 rounded-xl border border-orange-500/60 bg-orange-500/10 px-3 py-2">
              <p className="text-[11px] font-bold leading-snug text-orange-300">
                {t('zone.approx').replace('{m}', String(sheetZone.radiusM))}
              </p>
            </div>

            <dl className="mt-2.5 divide-y divide-ink-600 rounded-xl border border-ink-600 bg-ink-800/70">
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-gold-400">{t('zone.strefa')}</dt>
                <dd className="font-mono text-xs font-bold text-neutral-100">
                  {sheetZone.radiusM >= 1000 ? `${(sheetZone.radiusM / 1000).toFixed(1)} km` : `${sheetZone.radiusM} m`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-gold-400">{t('zone.lokalizacja')}</dt>
                <dd className="font-mono text-xs font-bold text-neutral-100">
                  {sheetZone.lat.toFixed(4)}, {sheetZone.lon.toFixed(4)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 px-3 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-gold-400">{t('zone.zrodlo')}</dt>
                <dd className="text-xs font-bold text-neutral-100">
                  {sheetZone.type === 'AZP' ? t('zone.src.azp') : t('zone.src.zabytek')}
                </dd>
              </div>
            </dl>

            {mutedZones.includes(`${sheetZone.lat},${sheetZone.lon}`) ? (
              <p className="mt-3 text-center text-[11px] font-bold text-moss-500">{t('zone.muted')}</p>
            ) : (
              <button
                type="button"
                onClick={() => toggleZoneMute(`${sheetZone.lat},${sheetZone.lon}`)}
                className="mt-3 w-full rounded-xl border border-ink-600 bg-ink-800 py-2.5 text-xs font-extrabold text-neutral-200 transition active:scale-[0.98]"
              >
                <Siren className="mr-1.5 inline h-3.5 w-3.5" />
                {t('zone.mute')}
              </button>
            )}
          </div>
        </div>
        );
      })()}

      {/* Bottom-left expedition pill */}
      <div className="absolute bottom-[92px] left-3 z-[600]">
        <button
          type="button"
          onClick={toggleTracking}
          className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black uppercase tracking-wide shadow-xl transition active:scale-95 ${
            tracking
              ? 'border border-red-500/70 bg-red-950/90 text-red-200'
              : 'bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-ink-950 shadow-gold-500/30'
          }`}
        >
          {tracking ? (
            <>
              <Square className="h-4 w-4" />
              {t('map.expeditionStop')}
              <span className="font-mono">{fmtTime(elapsed)}</span>
              <span className="font-mono">{trackDistance >= 1000 ? `${(trackDistance / 1000).toFixed(2)} km` : `${Math.round(trackDistance)} m`}</span>
            </>
          ) : (
            <>
              <Timer className="h-4 w-4" />
              {t('map.expeditionStart')}
            </>
          )}
        </button>
        {tracking && <p className="mt-1 rounded-lg bg-ink-950/80 px-2.5 py-1 text-[10px] text-neutral-300 backdrop-blur">{t('map.trackSavedOnMove')}</p>}
      </div>

      {locateError && (
        <div className="absolute inset-x-3 top-[150px] z-[620] rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300 backdrop-blur">
          {locateError}
        </div>
      )}
    </div>
  );
}

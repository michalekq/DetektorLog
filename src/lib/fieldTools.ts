import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import { getDistance, getBearing } from './geoUtils';

/** Public GUGiK cadastral parcels WMS (Krajowa Integracja Ewidencji Gruntów). */
export const GUGIK_WMS_URL = 'https://integracja.gugik.gov.pl/cgi-bin/KrajowaIntegracjaEwidencjiGruntow';
export const GUGIK_LAYERS = 'dzialki,numery_dzialek';

/** GDOŚ protected areas (national parks + nature reserves) WMS. */
export const GDOS_WMS_URL = 'https://wms.gdos.gov.pl/geoserver/gdos_int/wms';
export const GDOS_LAYERS = 'gdos_int:ParkiNarodowe,gdos_int:Rezerwaty';
/** Official Geoportal shaded relief WMS for LiDAR/NMT terrain shading. */
export const LIDAR_WMS_URL = 'https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMT/GRID1/WMS/ShadedRelief';
export const LIDAR_LAYERS = 'Raster';

export type LayerStatus = 'loading' | 'loaded' | 'error';

export function WmsLayer({
  url,
  layers,
  visible,
  opacity = 0.8,
  onStatus,
}: {
  url: string;
  layers: string;
  visible: boolean;
  opacity?: number;
  onStatus?: (s: LayerStatus) => void;
}) {
  const map = useMap();
  const layerRef = useRef<L.TileLayer.WMS | null>(null);

  useEffect(() => {
    if (!visible) return;
    const wms = L.tileLayer.wms(url, {
      layers,
      format: 'image/png',
      transparent: true,
      version: '1.1.1',
      opacity,
      attribution: 'GUGiK / GDOŚ',
    });
    let settled = false;
    onStatus?.('loading');
    wms.on('tileload', () => {
      if (!settled) {
        settled = true;
        onStatus?.('loaded');
      }
    });
    wms.on('tileerror', () => {
      if (!settled) {
        settled = true;
        onStatus?.('error');
      }
    });
    wms.addTo(map);
    layerRef.current = wms;
    return () => {
      wms.off('tileload');
      wms.off('tileerror');
      wms.remove();
      layerRef.current = null;
    };
  }, [map, url, layers, visible, onStatus]);

  useEffect(() => {
    layerRef.current?.setOpacity(opacity);
  }, [opacity]);

  return null;
}

export type ZoneType =
  | 'AZP'
  | 'park'
  | 'rezerwat'
  | 'cmentarz'
  | 'archaeological'
  | 'fortification'
  | 'tumulus'
  | 'heritage'
  | 'protected';

export interface RestrictedZone {
  lat: number;
  lon: number;
  /** Buffer radius drawn/alerted around the site (m). */
  radiusM: number;
  name: string;
  type: ZoneType;
}

const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

interface OverpassElement {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function classifyZone(tags: Record<string, string>): ZoneType {
  if (tags.boundary === 'protected_area') return 'protected';
  if (tags.site_type === 'fortification' || tags.site_type === 'tumulus') return 'fortification';
  if (tags.historic === 'castle' || tags.historic === 'fort') return 'fortification';
  if (tags.historic === 'archaeological_site') return 'archaeological';
  return 'heritage';
}

/**
 * Fetches real protected areas and archaeological sites around the map center
 * from the free Overpass API (works worldwide, radius in meters).
 */
export function useOverpassZones(
  center: { lat: number; lon: number } | null,
  radiusM = 20000
): { zones: RestrictedZone[]; status: 'idle' | 'loading' | 'ready' | 'error' } {
  const [zones, setZones] = useState<RestrictedZone[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const lastCenterRef = useRef<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    if (!center) return;
    const last = lastCenterRef.current;
    if (last && getDistance(last, center) < 2000) return;
    const id = window.setTimeout(async () => {
      lastCenterRef.current = { lat: center.lat, lon: center.lon };
      setStatus('loading');
      const around = `(around:${radiusM},${center.lat.toFixed(5)},${center.lon.toFixed(5)})`;
      const query = `[out:json][timeout:25];(
        node["historic"~"^(archaeological_site|castle|fort)$"]${around};
        way["historic"~"^(archaeological_site|castle|fort)$"]${around};
        node["heritage"]${around};
        way["heritage"]${around};
        relation["boundary"="protected_area"]${around};
      );out center tags;`;
      try {
        let data: { elements?: OverpassElement[] } | null = null;
        for (const url of OVERPASS_URLS) {
          try {
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: `data=${encodeURIComponent(query)}`,
            });
            if (res.ok) {
              data = (await res.json()) as { elements?: OverpassElement[] };
              break;
            }
          } catch {
            // try next mirror
          }
        }
        if (!data) throw new Error('overpass unavailable');
        const seen = new Set<string>();
        const out: RestrictedZone[] = [];
        for (const el of data.elements ?? []) {
          const p =
            el.lat != null && el.lon != null
              ? { lat: el.lat, lon: el.lon }
              : el.center;
          if (!p) continue;
          const tags = el.tags ?? {};
          const name =
            tags.name ??
            tags.ref ??
            tags.archaeological_site ??
            tags.site_type ??
            tags.heritage ??
            '';
          const key = `${p.lat.toFixed(5)},${p.lon.toFixed(5)},${name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            lat: p.lat,
            lon: p.lon,
            radiusM: 150,
            name: name || '—',
            type: classifyZone(tags),
          });
        }
        setZones(out);
        setStatus('ready');
      } catch {
        setStatus('error');
      }
    }, 600);
    return () => window.clearTimeout(id);
  }, [center, radiusM]);

  return { zones, status };
}

function playAlertSound(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    window.setTimeout(() => ctx.close(), 500);
  } catch {
    // audio unavailable
  }
}

export function useZoneAlerts(
  zones: RestrictedZone[],
  enabled: boolean,
  onZoneNear?: (zone: RestrictedZone, distanceM: number) => void
): void {
  const [lastAlert, setLastAlert] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let watch: number | null = null;
    if ('geolocation' in navigator) {
      watch = navigator.geolocation.watchPosition(
        (pos) => {
          for (const zone of zones) {
            const d = getDistance(
              { lat: pos.coords.latitude, lon: pos.coords.longitude },
              { lat: zone.lat, lon: zone.lon }
            );
            if (d <= zone.radiusM && lastAlert !== zone.name) {
              setLastAlert(zone.name);
              navigator.vibrate?.([300, 150, 300, 150, 300]);
              playAlertSound();
              onZoneNear?.(zone, d);
              break;
            } else if (d > zone.radiusM * 1.2 && lastAlert === zone.name) {
              setLastAlert(null);
            }
          }
        },
        () => undefined,
        { enableHighAccuracy: false, maximumAge: 15000 }
      );
    }
    return () => {
      if (watch != null) navigator.geolocation.clearWatch(watch);
    };
  }, [enabled, zones, lastAlert, onZoneNear]);
}

export interface CarPosition {
  lat: number;
  lon: number;
}

export function useCarPosition(): {
  car: CarPosition | null;
  save: (p: CarPosition) => void;
  clear: () => void;
  myPos: CarPosition | null;
} {
  const [car, setCarState] = useState<CarPosition | null>(() => {
    try {
      const raw = localStorage.getItem('detektorlog.car');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [myPos, setMyPos] = useState<CarPosition | null>(null);

  useEffect(() => {
    if (!car) return;
    let watch: number | null = null;
    watch = navigator.geolocation.watchPosition(
      (pos) => setMyPos({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
    return () => {
      if (watch != null) navigator.geolocation.clearWatch(watch);
    };
  }, [car]);

  const save = (p: CarPosition) => {
    setCarState(p);
    try {
      localStorage.setItem('detektorlog.car', JSON.stringify(p));
    } catch {
      // ignore
    }
  };

  const clear = () => {
    setCarState(null);
    try {
      localStorage.removeItem('detektorlog.car');
    } catch {
      // ignore
    }
  };

  return { car, save, clear, myPos };
}

/** Heading from the device orientation sensor (0 = north). iOS requires permission. */
export function useDeviceHeading(): { heading: number | null; requestPermission: () => Promise<boolean> } {
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const e = event as DeviceOrientationEvent & { webkitCompassHeading?: number };
      const h = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null);
      if (h != null) setHeading(h);
    };
    window.addEventListener('deviceorientationabsolute', handler as EventListener);
    window.addEventListener('deviceorientation', handler as EventListener);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handler as EventListener);
      window.removeEventListener('deviceorientation', handler as EventListener);
    };
  }, []);

  const requestPermission = async () => {
    const anyOrientation = (
      window as unknown as {
        DeviceOrientationEvent?: { requestPermission?: () => Promise<'granted' | 'denied'> };
      }
    ).DeviceOrientationEvent;
    if (anyOrientation?.requestPermission) {
      try {
        return (await anyOrientation.requestPermission()) === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  };

  return { heading, requestPermission };
}

/** GPS course (movement direction) fallback when no compass sensor exists. */
export function useGpsHeading(myPos: CarPosition | null): number | null {
  const prevRef = useRef<CarPosition | null>(null);
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (!myPos) return;
    const prev = prevRef.current;
    prevRef.current = myPos;
    if (!prev) return;
    const d = getDistance(prev, myPos);
    if (d > 3) setHeading(getBearing(prev, myPos));
  }, [myPos]);

  return heading;
}

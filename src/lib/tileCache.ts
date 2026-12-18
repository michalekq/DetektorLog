const CACHE_NAME = 'detektorlog-tiles-v1';

export interface Bbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

function lonToX(lon: number, z: number): number {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, z));
}

function latToY(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  const clamped = Math.max(-85.05, Math.min(85.05, lat));
  const r = (clamped * Math.PI) / 180;
  void rad;
  return Math.floor(
    ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * Math.pow(2, z)
  );
}

/**
 * Downloads all tiles covering the selected bbox into the browser Cache API
 * so the map keeps working without internet.
 */
export async function cacheBboxTiles(
  bbox: Bbox,
  zoomLevels: number[],
  layerUrls: string[]
): Promise<number> {
  if (!('caches' in window)) throw new Error('Cache API niedostępna');
  const cache = await caches.open(CACHE_NAME);
  let count = 0;

  for (const z of zoomLevels) {
    const n = Math.pow(2, z);
    const x0 = lonToX(bbox.west, z);
    const x1 = lonToX(bbox.east, z);
    const y0 = latToY(bbox.north, z);
    const y1 = latToY(bbox.south, z);

    for (let tx = Math.min(x0, x1); tx <= Math.max(x0, x1); tx++) {
      for (let ty = Math.min(y0, y1); ty <= Math.max(y0, y1); ty++) {
        for (const layerUrl of layerUrls) {
          const url = layerUrl
            .replace('{z}', String(z))
            .replace('{x}', String(((tx % n) + n) % n))
            .replace('{y}', String(((ty % n) + n) % n))
            .replace('{s}', 'a');
          try {
            const resp = await fetch(url, { mode: 'cors' });
            if (resp.ok) {
              await cache.put(url, resp.clone());
              count++;
            }
          } catch {
            // tile failed (CORS or network), skip
          }
        }
      }
    }
  }
  return count;
}

export async function getCachedTile(url: string): Promise<Response | undefined> {
  if (!('caches' in window)) return undefined;
  const cache = await caches.open(CACHE_NAME);
  return cache.match(url);
}

export async function clearTileCache(): Promise<void> {
  if (!('caches' in window)) return;
  await caches.delete(CACHE_NAME);
}

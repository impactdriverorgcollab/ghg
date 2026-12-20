/**
 * The arithmetic of a slippy map (Web Mercator, 256 pixel tiles), kept apart from the screen so it can be tested on its own.
 * At zoom z the whole world is 256 * 2^z pixels wide. A "world pixel" is a position on that whole picture.
 */
export const TILE = 256;
export const MAX_LAT = 85.0511287798; // the edge of the Mercator world
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 17;

export interface LatLng {
  lat: number;
  lng: number;
}
export interface Pixel {
  x: number;
  y: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
export const worldSize = (zoom: number) => TILE * 2 ** zoom;

export function project({ lat, lng }: LatLng, zoom: number): Pixel {
  const size = worldSize(zoom);
  const sin = Math.sin((clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

export function unproject({ x, y }: Pixel, zoom: number): LatLng {
  const size = worldSize(zoom);
  const n = Math.PI - (2 * Math.PI * y) / size;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / size) * 360 - 180 };
}

/** The centre and zoom that show every point with some room round the edge. One point (or none) gets a sensible close view. */
export function fitView(points: LatLng[], width: number, height: number, padding = 48): { center: LatLng; zoom: number } {
  if (points.length === 0) return { center: { lat: 6.5, lng: 5.5 }, zoom: 6 }; // the Niger Delta region, as a calm starting point
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const box = { n: Math.max(...lats), s: Math.min(...lats), e: Math.max(...lngs), w: Math.min(...lngs) };
  const center = { lat: (box.n + box.s) / 2, lng: (box.e + box.w) / 2 };
  if (box.n === box.s && box.e === box.w) return { center, zoom: 13 };
  for (let z = MAX_ZOOM; z >= MIN_ZOOM; z--) {
    const a = project({ lat: box.n, lng: box.w }, z);
    const b = project({ lat: box.s, lng: box.e }, z);
    if (Math.abs(b.x - a.x) <= width - padding * 2 && Math.abs(b.y - a.y) <= height - padding * 2) return { center, zoom: z };
  }
  return { center, zoom: MIN_ZOOM };
}

export interface PlacedTile {
  key: string;
  url: string;
  left: number;
  top: number;
}

/** The tiles that cover the view, and where each goes on screen (in pixels from the top left of the map). */
export function visibleTiles(center: LatLng, zoom: number, width: number, height: number, template: string): PlacedTile[] {
  const c = project(center, zoom);
  const topLeft = { x: c.x - width / 2, y: c.y - height / 2 };
  const count = 2 ** zoom;
  const out: PlacedTile[] = [];
  for (let tx = Math.floor(topLeft.x / TILE); tx <= Math.floor((topLeft.x + width) / TILE); tx++) {
    for (let ty = Math.floor(topLeft.y / TILE); ty <= Math.floor((topLeft.y + height) / TILE); ty++) {
      if (ty < 0 || ty >= count) continue; // above the top or below the bottom of the world
      const wrapped = ((tx % count) + count) % count; // the world repeats sideways
      out.push({ key: `${zoom}/${tx}/${ty}`, url: template.replace("{z}", String(zoom)).replace("{x}", String(wrapped)).replace("{y}", String(ty)), left: Math.round(tx * TILE - topLeft.x), top: Math.round(ty * TILE - topLeft.y) });
    }
  }
  return out;
}

/** Where a point is on screen, in pixels from the top left of the map. */
export function toScreen(point: LatLng, center: LatLng, zoom: number, width: number, height: number): Pixel {
  const p = project(point, zoom);
  const c = project(center, zoom);
  return { x: p.x - c.x + width / 2, y: p.y - c.y + height / 2 };
}

/** The centre after the map is dragged by (dx, dy) pixels. */
export function panBy(center: LatLng, zoom: number, dx: number, dy: number): LatLng {
  const c = project(center, zoom);
  const moved = unproject({ x: c.x - dx, y: clamp(c.y - dy, 0, worldSize(zoom)) }, zoom);
  return { lat: clamp(moved.lat, -MAX_LAT, MAX_LAT), lng: ((((moved.lng + 180) % 360) + 360) % 360) - 180 };
}

export const clampZoom = (z: number) => clamp(Math.round(z), MIN_ZOOM, MAX_ZOOM);

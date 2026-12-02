/**
 * Map helpers: turn addresses into coordinates, find a driving route, and measure distances.
 * Uses free OpenStreetMap services (Nominatim for addresses, OSRM for routes). Both are fine for
 * development and small launches, but they have fair-use limits.
 */

export type LatLng = { lat: number; lng: number };
export type RouteInfo = { points: LatLng[]; distanceM: number; durationS: number };

const CACHE_KEY = "taskza_geocode_v2";
// Prefer results around Gauteng (Pretoria and Johannesburg) when we know nothing else.
const GAUTENG_BOX = { left: 27.5, top: -25.3, right: 29.0, bottom: -26.6 };
let queue: Promise<unknown> = Promise.resolve();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readCache(): Record<string, LatLng | null> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, LatLng | null>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: skip caching */
  }
}

/** Finds the coordinates of a South African address, spaced out to respect Nominatim's 1-per-second rule. */
/**
 * Finds the coordinates of a South African address. Results are nudged towards `near` (for example
 * the pickup, when looking up the drop-off) or towards Gauteng, so common street names land in the
 * right town. Requests are spaced out to respect Nominatim's 1-per-second rule.
 */
export function geocodeAddress(address: string | undefined | null, near?: LatLng | null): Promise<LatLng | null> {
  const text = (address ?? "").trim();
  if (!text) return Promise.resolve(null);
  const bias = near ? `${near.lat.toFixed(1)},${near.lng.toFixed(1)}` : "gp";
  const key = `${bias}|${text.toLowerCase()}`;

  const cached = readCache();
  if (key in cached) return Promise.resolve(cached[key]);

  const box = near
    ? { left: near.lng - 0.3, top: near.lat + 0.3, right: near.lng + 0.3, bottom: near.lat - 0.3 }
    : GAUTENG_BOX;

  const job = queue.then(async () => {
    const again = readCache();
    if (key in again) return again[key];

    let result: LatLng | null = null;
    try {
      const url =
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=za" +
        `&viewbox=${box.left},${box.top},${box.right},${box.bottom}&bounded=0&q=` +
        encodeURIComponent(text);
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const rows = (await res.json()) as Array<{ lat: string; lon: string }>;
        if (rows[0]) result = { lat: Number(rows[0].lat), lng: Number(rows[0].lon) };
      }
    } catch {
      result = null;
    }

    const latest = readCache();
    latest[key] = result;
    writeCache(latest);
    await sleep(1100);
    return result;
  });
  queue = job.catch(() => null);
  return job as Promise<LatLng | null>;
}

/** Driving route between two points, or null if the routing service can't be reached. */
export async function getRoute(from: LatLng, to: LatLng): Promise<RouteInfo | null> {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}` +
      "?overview=full&geometries=geojson";
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route) return null;
    return {
      points: (route.geometry.coordinates as Array<[number, number]>).map(([lng, lat]) => ({ lat, lng })),
      distanceM: route.distance,
      durationS: route.duration,
    };
  } catch {
    return null;
  }
}

/** Straight-line distance in metres. */
export function haversineM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export function formatEta(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
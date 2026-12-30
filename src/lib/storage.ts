import type { Place } from './types';

const PREFIX = 'weather-nexus:';
const CACHE = `${PREFIX}cache:`;
const MAX_CACHE_ENTRIES = 24;

export function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null');
  } catch {
    return null;
  }
}

/** Storage can be full or blocked (private browsing). The app still works, it just forgets. */
export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* not persisted */
  }
}

export interface Cached<T> { data: T; at: number }

export const readCache = <T>(key: string): Cached<T> | null => load(`cache:${key}`) as Cached<T> | null;

export function writeCache<T>(key: string, entry: Cached<T>): void {
  save(`cache:${key}`, entry);
  const entries = Object.keys(localStorage).filter((k) => k.startsWith(CACHE));
  if (entries.length <= MAX_CACHE_ENTRIES) return;
  const age = (k: string) => (load(k.slice(PREFIX.length)) as Cached<unknown> | null)?.at ?? 0;
  entries
    .map((k) => [k, age(k)] as const)
    .sort((a, b) => a[1] - b[1])
    .slice(0, entries.length - MAX_CACHE_ENTRIES)
    .forEach(([k]) => localStorage.removeItem(k));
}

const isPlace = (v: unknown): v is Place => {
  const p = v as Place | null;
  return !!p && typeof p.id === 'string' && typeof p.name === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lon);
};
export const loadPlace = (key: string): Place | null => {
  const value = load(key);
  return isPlace(value) ? value : null;
};
export const loadPlaces = (key: string): Place[] => {
  const value = load(key);
  return Array.isArray(value) ? value.filter(isPlace) : [];
};

// ---------------------------------------------------------------- shareable links

export function placeToQuery(place: Place): string {
  const params = new URLSearchParams({ lat: String(place.lat), lon: String(place.lon), name: place.name });
  if (place.countryCode) params.set('cc', place.countryCode);
  return `?${params}`;
}

export function placeFromQuery(search: string): Place | null {
  const params = new URLSearchParams(search);
  const lat = parseFloat(params.get('lat') ?? '');
  const lon = parseFloat(params.get('lon') ?? '');
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
  return {
    id: `link:${lat},${lon}`,
    name: params.get('name')?.trim().slice(0, 80) || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
    countryCode: params.get('cc')?.slice(0, 2).toUpperCase() || undefined,
    lat,
    lon,
  };
}

export const samePlace = (a: Place, b: Place): boolean =>
  Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

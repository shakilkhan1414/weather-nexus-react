import type { Settings } from './settings';

/**
 * Forecast times are the place's wall clock without an offset. They are parsed as if they were
 * UTC and always formatted as UTC, so the viewer's own time zone can never shift them.
 */
export const parseLocal = (iso: string): Date =>
  new Date(`${iso.length === 10 ? `${iso}T00:00` : iso}Z`);

/** The current wall-clock time at a place, in the same format the API uses. */
export const placeNow = (utcOffset: number, now = Date.now()): string =>
  new Date(now + utcOffset * 1000).toISOString().slice(0, 16);

export function formatTime(iso: string, clock: Settings['clock']): string {
  const [h, m] = iso.slice(11, 16).split(':').map(Number);
  if (clock === '24') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const minutes = m ? `:${String(m).padStart(2, '0')}` : '';
  return `${h % 12 || 12}${minutes} ${h < 12 ? 'AM' : 'PM'}`;
}

export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(parseLocal(iso));

export function dayLabel(date: string, today: string): string {
  const diff = Math.round((+parseLocal(date) - +parseLocal(today)) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return formatDate(date, { weekday: 'short' });
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export const minutesOfDay = (iso: string): number =>
  Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

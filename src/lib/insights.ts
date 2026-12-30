import { dayLabel, formatDate, formatTime, minutesOfDay } from './time';
import type { Settings } from './settings';
import type { Current, Day, Forecast, Hour } from './types';
import type { Format } from './units';
import { describe, isFreezingRain, isWet } from './wmo';

/** Hours from the current one onwards. */
export const upcomingHours = (hours: Hour[], now: string, count: number): Hour[] => {
  const start = hours.findIndex((h) => h.time.slice(0, 13) >= now.slice(0, 13));
  return start === -1 ? [] : hours.slice(start, start + count);
};

export const upcomingDays = (days: Day[], now: string): Day[] => days.filter((d) => d.date >= now.slice(0, 10));

const LIKELY = 50;

export function summarize(f: Forecast, now: string, fmt: Format, clock: Settings['clock']): string {
  const next = upcomingHours(f.hours, now, 18);
  const today = upcomingDays(f.days, now)[0];
  const parts: string[] = [];
  const wetAt = (h: Hour) => isWet(h.code) && (h.pop ?? 100) >= LIKELY;

  if (isWet(f.current.code)) {
    const dry = next.findIndex((h) => !wetAt(h));
    const what = describe(f.current.code).label;
    parts.push(dry > 0 ? `${what} now, easing around ${formatTime(next[dry].time, clock)}.` : `${what} now.`);
  } else {
    const wet = next.find(wetAt);
    parts.push(
      wet
        ? `${describe(f.current.code).label} now, with ${describe(wet.code).label.toLowerCase()} likely around ${formatTime(wet.time, clock)}.`
        : `${describe(f.current.code).label} now, and probably dry for the next ${next.length} hours.`,
    );
  }
  if (today) parts.push(`High ${fmt.temp(today.max)}, low ${fmt.temp(today.min)}.`);
  const gust = Math.max(0, ...next.map((h) => h.gust));
  if (gust >= 50) parts.push(`Gusts up to ${fmt.wind(gust)}.`);
  return parts.join(' ');
}

export function describeNowcast(steps: Forecast['nowcast'], clock: Settings['clock']): string {
  const wet = steps.map((s) => s.precip >= 0.1);
  if (!wet.includes(true)) return 'No rain or snow expected in the next 3 hours.';
  if (wet[0]) {
    const stop = wet.indexOf(false);
    return stop === -1 ? 'Wet for at least the next 3 hours.' : `Stopping around ${formatTime(steps[stop].time, clock)}.`;
  }
  return `Starting around ${formatTime(steps[wet.indexOf(true)].time, clock)}.`;
}

export interface Advisory { title: string; detail: string; level: 'warning' | 'serious' }

/** Thresholds over the next 48 hours. These are derived from the forecast and are not official warnings. */
export function advisories(f: Forecast, now: string, fmt: Format): Advisory[] {
  const hours = upcomingHours(f.hours, now, 48);
  if (!hours.length) return [];
  const today = now.slice(0, 10);
  const list: Advisory[] = [];
  const when = (h: Hour) => {
    const label = dayLabel(h.time.slice(0, 10), today);
    return label === 'Today' || label === 'Tomorrow' ? label.toLowerCase() : `on ${formatDate(h.time.slice(0, 10), { weekday: 'long' })}`;
  };
  const peak = (key: (h: Hour) => number) => hours.reduce((a, b) => (key(b) > key(a) ? b : a));
  const total = (key: (h: Hour) => number) => hours.reduce((sum, h) => sum + key(h), 0);

  const storm = hours.find((h) => h.code >= 95);
  if (storm) list.push({ title: 'Thunderstorms', detail: `Possible ${when(storm)}.`, level: 'serious' });

  const gust = peak((h) => h.gust);
  if (gust.gust >= 65) {
    list.push({ title: 'Strong wind', detail: `Gusts up to ${fmt.wind(gust.gust)} ${when(gust)}.`, level: gust.gust >= 90 ? 'serious' : 'warning' });
  }
  const snow = total((h) => h.snow);
  if (snow >= 5) list.push({ title: 'Snowfall', detail: `About ${fmt.snow(snow)} in the next 48 hours.`, level: snow >= 15 ? 'serious' : 'warning' });

  const rain = total((h) => (h.snow > 0 ? 0 : h.precip));
  if (rain >= 30) list.push({ title: 'Heavy rain', detail: `About ${fmt.precip(rain)} in the next 48 hours.`, level: rain >= 60 ? 'serious' : 'warning' });

  const ice = hours.find((h) => isFreezingRain(h.code));
  if (ice) list.push({ title: 'Freezing rain', detail: `Icy surfaces likely ${when(ice)}.`, level: 'serious' });

  const hot = peak((h) => h.feels);
  if (hot.feels >= 35) list.push({ title: 'Heat', detail: `Feels like ${fmt.temp(hot.feels)} ${when(hot)}.`, level: hot.feels >= 40 ? 'serious' : 'warning' });

  const cold = peak((h) => -h.feels);
  if (cold.feels <= -15) list.push({ title: 'Extreme cold', detail: `Feels like ${fmt.temp(cold.feels)} ${when(cold)}.`, level: cold.feels <= -27 ? 'serious' : 'warning' });

  const uv = peak((h) => h.uv ?? 0);
  if ((uv.uv ?? 0) >= 8) list.push({ title: 'Very high UV', detail: `Index ${Math.round(uv.uv ?? 0)} ${when(uv)}. Cover up and use sunscreen.`, level: 'warning' });

  const fog = hours.slice(0, 24).find((h) => h.visibility != null && h.visibility < 500);
  if (fog) list.push({ title: 'Dense fog', detail: `Visibility down to ${fmt.distance(fog.visibility)} ${when(fog)}.`, level: 'warning' });

  return list;
}

export interface Activity { name: string; score: number; reason: string; bestTime: string | null }

type Penalty = [points: number, reason: string];
const over = (value: number, limit: number, perUnit: number) => Math.max(0, value - limit) * perUnit;
const outside = (value: number, low: number, high: number, perUnit: number) =>
  over(value, high, perUnit) + over(low, value, perUnit);
const wetness = (h: Hour) => (h.pop ?? 0) * 0.6 + Math.min(40, h.precip * 40);

const ACTIVITIES: { name: string; night?: boolean; rate: (h: Hour) => Penalty[] }[] = [
  {
    name: 'Running',
    rate: (h) => [[outside(h.feels, 4, 18, 3.5), h.feels > 18 ? 'warmth' : 'cold'], [wetness(h), 'rain risk'], [over(h.wind, 25, 2), 'wind']],
  },
  {
    name: 'Cycling',
    rate: (h) => [[outside(h.feels, 10, 26, 3.5), h.feels > 26 ? 'heat' : 'cold'], [wetness(h) * 1.2, 'rain risk'], [over(h.gust, 30, 2), 'gusts']],
  },
  {
    name: 'Picnic',
    rate: (h) => [[outside(h.feels, 18, 28, 5), h.feels > 28 ? 'heat' : 'cold'], [wetness(h) * 1.3, 'rain risk'], [over(h.wind, 18, 2), 'wind']],
  },
  {
    name: 'Drying laundry',
    rate: (h) => [[wetness(h) * 1.5, 'rain risk'], [over(h.humidity, 60, 1.8), 'damp air'], [over(10, h.temp, 3), 'cold']],
  },
  {
    name: 'Stargazing',
    night: true,
    rate: (h) => [[h.cloud, 'cloud'], [wetness(h), 'rain risk'], [over(10_000, h.visibility ?? 10_000, 0.006), 'haze']],
  },
];

/** Scores each activity from 0 to 100 at its best hour within the next 24. */
export function rateActivities(f: Forecast, now: string): Activity[] {
  const hours = upcomingHours(f.hours, now, 24);
  return ACTIVITIES.map(({ name, night = false, rate }) => {
    let best: Activity = { name, score: 0, bestTime: null, reason: night ? 'No dark hours in the next day' : 'No daylight in the next day' };
    for (const h of hours) {
      if (h.isDay === night) continue;
      const penalties = rate(h).sort((a, b) => b[0] - a[0]);
      const score = Math.max(0, Math.round(100 - penalties.reduce((sum, [p]) => sum + p, 0)));
      if (best.bestTime === null || score > best.score) {
        best = { name, score, bestTime: h.time, reason: penalties[0][0] >= 10 ? `held back by ${penalties[0][1]}` : 'good conditions' };
      }
    }
    return best;
  });
}

export function whatToWear(current: Current, hours: Hour[]): string[] {
  const next = hours.slice(0, 12);
  const feels = Math.min(current.feels, ...next.map((h) => h.feels));
  const items: string[] = [];
  if (feels < -5) items.push('Heavy winter coat', 'Hat, scarf and gloves');
  else if (feels < 5) items.push('Winter coat', 'Hat and gloves');
  else if (feels < 12) items.push('Warm jacket');
  else if (feels < 18) items.push('Light jacket or jumper');
  else items.push('Light clothes');
  if (next.some((h) => h.snow > 0)) items.push('Waterproof boots');
  else if (next.some((h) => isWet(h.code) && (h.pop ?? 100) >= 40)) {
    items.push(next.some((h) => h.gust >= 45) ? 'Rain jacket (too windy for an umbrella)' : 'Umbrella');
  }
  if (next.some((h) => (h.uv ?? 0) >= 3)) items.push('Sunglasses and sunscreen');
  return items;
}

/** Change in sea-level pressure over the next three hours. */
export function pressureTrend(hours: Hour[]): 'Rising' | 'Falling' | 'Steady' {
  const change = hours.length > 3 ? hours[3].pressure - hours[0].pressure : 0;
  return change >= 1 ? 'Rising' : change <= -1 ? 'Falling' : 'Steady';
}

export interface Band { label: string; tone: 'good' | 'warning' | 'serious' | 'critical'; advice: string }
const pickBand = (value: number, bands: [number, Band][]): Band =>
  (bands.find(([limit]) => value <= limit) ?? bands[bands.length - 1])[1];

export const aqiBand = (aqi: number): Band =>
  pickBand(aqi, [
    [50, { label: 'Good', tone: 'good', advice: 'Air quality is fine for everyone.' }],
    [100, { label: 'Moderate', tone: 'warning', advice: 'Unusually sensitive people may want to take it easy outdoors.' }],
    [150, { label: 'Unhealthy for sensitive groups', tone: 'serious', advice: 'Sensitive groups should cut back on long outdoor effort.' }],
    [200, { label: 'Unhealthy', tone: 'critical', advice: 'Everyone should cut back on long outdoor effort.' }],
    [300, { label: 'Very unhealthy', tone: 'critical', advice: 'Avoid outdoor effort where you can.' }],
    [Infinity, { label: 'Hazardous', tone: 'critical', advice: 'Stay indoors and keep windows closed.' }],
  ]);

export const uvBand = (uv: number): Band =>
  pickBand(Math.round(uv), [
    [2, { label: 'Low', tone: 'good', advice: 'No protection needed.' }],
    [5, { label: 'Moderate', tone: 'warning', advice: 'Seek shade around midday.' }],
    [7, { label: 'High', tone: 'serious', advice: 'Wear sunscreen and a hat.' }],
    [10, { label: 'Very high', tone: 'critical', advice: 'Avoid the midday sun.' }],
    [Infinity, { label: 'Extreme', tone: 'critical', advice: 'Stay out of the midday sun.' }],
  ]);

/** How closely the models' daily highs agree. */
export const agreement = (spread: number): Band =>
  pickBand(spread, [
    [2.5, { label: 'High', tone: 'good', advice: 'The models agree closely.' }],
    [5, { label: 'Medium', tone: 'warning', advice: 'The models differ a little.' }],
    [Infinity, { label: 'Low', tone: 'serious', advice: 'The models disagree, so expect changes.' }],
  ]);

/** Sun position through the day: 0 at sunrise, 1 at sunset, null at night. */
export function sunProgress(day: Day, now: string): number | null {
  if (day.daylight <= 0) return null;
  if (day.daylight >= 86_400) return minutesOfDay(now) / 1440;
  const start = minutesOfDay(day.sunrise);
  const progress = (minutesOfDay(now) - start) / (day.daylight / 60);
  return progress < 0 || progress > 1 ? null : progress;
}

import { describe as suite, expect, it } from 'vitest';
import { climateRanges, parseClimate, parseForecast, parseModels, type RawForecast } from './api';
import { niceScale } from './chart';
import { moonPhase, nextMoon } from './astro';
import {
  advisories, aqiBand, describeNowcast, pressureTrend, rateActivities, summarize, sunProgress, upcomingHours, uvBand, whatToWear,
} from './insights';
import { defaultSettings, sanitizeSettings } from './settings';
import { placeFromQuery, placeToQuery } from './storage';
import { dayLabel, formatDate, formatTime, placeNow } from './time';
import type { Day, Forecast, Hour } from './types';
import { beaufort, compass, createFormat } from './units';
import { describe } from './wmo';

const metric = defaultSettings('de-CH');
const imperial = defaultSettings('en-US');
const fmt = createFormat(metric);

const hour = (i: number, over: Partial<Hour> = {}): Hour => ({
  time: new Date(Date.UTC(2026, 5, 1, i)).toISOString().slice(0, 16),
  temp: 15, feels: 15, humidity: 50, dew: 5, pop: 0, precip: 0, snow: 0, code: 1, pressure: 1015, cloud: 10,
  visibility: 20_000, wind: 8, windDir: 200, gust: 15, uv: 1, isDay: i % 24 >= 6 && i % 24 < 21, ...over,
});
const day: Day = {
  date: '2026-06-01', code: 1, max: 22, min: 11, feelsMax: 22, feelsMin: 10, sunrise: '2026-06-01T05:00',
  sunset: '2026-06-01T21:00', daylight: 57_600, sunshine: 40_000, uv: 5, precip: 0, snow: 0, pop: 0, wind: 10, gust: 20, windDir: 200,
};
const forecast = (change: (i: number) => Partial<Hour> = () => ({}), current: Partial<Forecast['current']> = {}): Forecast => ({
  timezone: 'UTC', utcOffset: 0, elevation: 0, nowcast: [], days: [day],
  hours: Array.from({ length: 72 }, (_, i) => hour(i, change(i))),
  current: { time: '2026-06-01T10:00', temp: 15, feels: 15, humidity: 50, isDay: true, precip: 0, code: 1, cloud: 10, pressure: 1015, wind: 8, windDir: 200, gust: 15, ...current },
});
const NOW = '2026-06-01T10:20';

suite('units', () => {
  it('converts from metric', () => {
    const us = createFormat(imperial);
    expect(us.temp(0)).toBe('32°');
    expect(us.temp(-40)).toBe('-40°');
    expect(us.tempDelta(5)).toBe('9.0°');
    expect(us.wind(100)).toBe('62 mph');
    expect(us.pressure(1013.25)).toBe('29.92 inHg');
    expect(us.precip(25.4)).toBe('1.00 in');
    expect(us.distance(16_093)).toBe('10 mi');
  });
  it('never prints negative zero, and shows a dash for missing values', () => {
    expect(fmt.temp(-0.3)).toBe('0°');
    expect(fmt.temp(null)).toBe('–');
    expect(fmt.distance(null)).toBe('–');
    expect(createFormat(imperial).precip(0.1)).toBe('<0.01 in');
    expect(fmt.precip(0)).toBe('0.0 mm');
  });
  it('names wind direction and force', () => {
    expect([0, 90, 246, 359, -90].map(compass)).toEqual(['N', 'E', 'WSW', 'N', 'W']);
    expect([0, 11.9, 75, 200].map((w) => beaufort(w).force)).toEqual([0, 2, 9, 12]);
  });
});

suite('time', () => {
  it('uses the place offset, not the viewer time zone', () => {
    const now = Date.UTC(2026, 11, 30, 23, 30);
    expect(placeNow(3600, now)).toBe('2026-12-31T00:30');
    expect(placeNow(-18_000, now)).toBe('2026-12-30T18:30');
    expect(formatDate('2026-12-30', { weekday: 'long' })).toBe('Wednesday');
  });
  it('formats clocks and day labels', () => {
    expect(formatTime('2026-01-01T00:05', '12')).toBe('12:05 AM');
    expect(formatTime('2026-01-01T13:00', '12')).toBe('1 PM');
    expect(formatTime('2026-01-01T09:05', '24')).toBe('09:05');
    expect(['2026-12-31', '2027-01-01', '2027-01-02'].map((d) => dayLabel(d, '2026-12-31'))).toEqual(['Today', 'Tomorrow', 'Sat']);
  });
});

suite('moon', () => {
  const near = (actual: number, expected: number) => expect(Math.abs(actual - expected)).toBeLessThan(2 * 3_600_000);
  it('matches published new and full moons within two hours', () => {
    near(nextMoon(0, Date.UTC(2024, 2, 20)), Date.UTC(2024, 3, 8, 18, 21)); // total solar eclipse
    near(nextMoon(180, Date.UTC(2025, 7, 20)), Date.UTC(2025, 8, 7, 18, 9)); // total lunar eclipse
    near(nextMoon(0, Date.UTC(2026, 7, 1)), Date.UTC(2026, 7, 12, 17, 37)); // total solar eclipse
  });
  it('names the phase and its illumination', () => {
    expect(moonPhase(Date.UTC(2025, 8, 7, 18)).name).toBe('Full moon');
    expect(moonPhase(Date.UTC(2025, 8, 7, 18)).illumination).toBeGreaterThan(0.99);
    expect(moonPhase(Date.UTC(2026, 7, 12, 17)).illumination).toBeLessThan(0.01);
  });
});

suite('parsing', () => {
  it('drops days and hours without data instead of showing zeros', () => {
    const list = (...v: (number | null)[]) => v;
    const zeros = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, list(0, null)]));
    const raw = {
      timezone: 'Europe/London', utc_offset_seconds: 0, elevation: 10,
      current: { time: '2026-12-30T11:15', temperature_2m: 9, is_day: 1, weather_code: 3 },
      hourly: { time: ['2026-12-30T11:00', '2027-01-14T23:00'], ...zeros(['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'precipitation_probability', 'precipitation', 'snowfall', 'weather_code', 'pressure_msl', 'cloud_cover', 'visibility', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'uv_index', 'is_day']) },
      daily: { time: ['2026-12-30', '2027-01-14'], sunrise: ['', ''], sunset: ['', ''], ...zeros(['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'apparent_temperature_max', 'apparent_temperature_min', 'daylight_duration', 'sunshine_duration', 'uv_index_max', 'precipitation_sum', 'snowfall_sum', 'precipitation_probability_max', 'wind_speed_10m_max', 'wind_gusts_10m_max', 'wind_direction_10m_dominant']) },
    } as unknown as RawForecast;
    const f = parseForecast(raw);
    expect(f.days.map((d) => d.date)).toEqual(['2026-12-30']);
    expect(f.hours).toHaveLength(1);
    expect(f.nowcast).toEqual([]);
  });
  it('compares only the models that cover a day', () => {
    const [a, b] = parseModels({
      time: ['2026-12-30', '2027-01-05'],
      temperature_2m_max_ecmwf_ifs025: [10, 9], temperature_2m_max_gfs_seamless: [12, 5], temperature_2m_max_meteofrance_seamless: [11, null],
      precipitation_sum_ecmwf_ifs025: [2, 0], precipitation_sum_gfs_seamless: [0.5, 0],
    } as unknown as Parameters<typeof parseModels>[0]);
    expect(a).toMatchObject({ mean: 11, spread: 2, wetModels: 1 });
    expect(b.highs).toHaveLength(2);
  });
  it('builds climate windows across the new year', () => {
    const ranges = climateRanges('2026-01-01');
    expect(ranges).toHaveLength(10);
    expect(ranges[0]).toEqual({ start: '2024-12-29', end: '2025-01-04' });
  });
  it('summarises climate records', () => {
    const daily = { time: ['2024-06-01', '2025-06-01'], temperature_2m_max: [20, 30], temperature_2m_min: [5, 10], precipitation_sum: [0, 4] };
    expect(parseClimate([{ daily }])).toMatchObject({ avgHigh: 25, recordHigh: { value: 30, year: 2025 }, recordLow: { value: 5, year: 2024 }, wetDayShare: 0.5 });
    expect(parseClimate([])).toBeNull();
  });
});

suite('insights', () => {
  it('starts from the current hour', () => {
    expect(upcomingHours(forecast().hours, NOW, 3).map((h) => h.time.slice(11))).toEqual(['10:00', '11:00', '12:00']);
    expect(upcomingHours(forecast().hours, '2027-01-01T00:00', 3)).toEqual([]);
  });
  it('says when rain starts, eases, or stays away', () => {
    const rain = forecast((i) => (i >= 15 ? { code: 61, pop: 80 } : {}));
    expect(summarize(rain, NOW, fmt, '24')).toContain('light rain likely around 15:00');
    const easing = forecast((i) => (i < 14 ? { code: 63, pop: 90 } : {}), { code: 63 });
    expect(summarize(easing, NOW, fmt, '24')).toContain('easing around 14:00');
    expect(summarize(forecast(), NOW, fmt, '24')).toContain('probably dry');
  });
  it('describes the nowcast', () => {
    const steps = (...p: number[]) => p.map((precip, i) => ({ time: `2026-06-01T1${i}:00`, precip }));
    expect(describeNowcast(steps(0, 0), '24')).toMatch(/^No rain/);
    expect(describeNowcast(steps(0, 1), '24')).toBe('Starting around 11:00.');
    expect(describeNowcast(steps(1, 0), '24')).toBe('Stopping around 11:00.');
    expect(describeNowcast(steps(1, 1), '24')).toMatch(/^Wet for/);
  });
  it('raises advisories only past their thresholds', () => {
    expect(advisories(forecast(), NOW, fmt)).toEqual([]);
    const rough = forecast((i) => (i === 20 ? { gust: 95, code: 95 } : {}));
    expect(advisories(rough, NOW, fmt).map((a) => a.title)).toEqual(['Thunderstorms', 'Strong wind']);
    expect(advisories(forecast(() => ({ feels: -20 })), NOW, fmt)[0]).toMatchObject({ title: 'Extreme cold' });
    expect(advisories(forecast((i) => (i === 50 ? { code: 95 } : {})), NOW, fmt)[0].detail).toBe('Possible on Wednesday.');
  });
  it('scores activities by the weather', () => {
    const score = (f: Forecast, name: string) => rateActivities(f, NOW).find((a) => a.name === name)!;
    expect(score(forecast(), 'Running').score).toBeGreaterThan(90);
    expect(score(forecast(() => ({ pop: 100, precip: 3 })), 'Running').score).toBeLessThan(10);
    expect(score(forecast(() => ({ isDay: true })), 'Stargazing')).toMatchObject({ score: 0, bestTime: null });
  });
  it('suggests clothing', () => {
    expect(whatToWear(forecast().current, [hour(1, { feels: -10, snow: 1 })])).toEqual(['Heavy winter coat', 'Hat, scarf and gloves', 'Waterproof boots']);
    expect(whatToWear(forecast().current, [hour(1, { code: 63, pop: 90, gust: 60 })])[1]).toMatch(/^Rain jacket/);
  });
  it('tracks the sun, including polar day and night', () => {
    expect(sunProgress(day, '2026-06-01T13:00')).toBe(0.5);
    expect(sunProgress(day, '2026-06-01T23:00')).toBeNull();
    expect(sunProgress({ ...day, daylight: 0 }, NOW)).toBeNull();
    expect(sunProgress({ ...day, daylight: 86_400 }, '2026-06-01T12:00')).toBe(0.5);
  });
  it('labels bands and trends', () => {
    expect([50, 51, 500].map((v) => aqiBand(v).label)).toEqual(['Good', 'Moderate', 'Hazardous']);
    expect([2.4, 7, 12].map((v) => uvBand(v).label)).toEqual(['Low', 'High', 'Extreme']);
    expect(pressureTrend([0, 1, 2, 3].map((i) => hour(i, { pressure: 1000 + i })))).toBe('Rising');
    expect(describe(999).label).toBe('Unknown conditions');
  });
});

suite('settings and links', () => {
  it('ignores unknown stored settings', () => {
    expect(sanitizeSettings({ temp: 'k', wind: 'kn', extra: 1 }, metric)).toEqual({ ...metric, wind: 'kn' });
    expect(sanitizeSettings('broken', metric)).toEqual(metric);
  });
  it('round-trips a shared place and rejects bad coordinates', () => {
    const place = { id: 'x', name: 'Zürich & Co', lat: 47.37, lon: 8.55, countryCode: 'CH' };
    expect(placeFromQuery(placeToQuery(place))).toMatchObject({ name: 'Zürich & Co', lat: 47.37, lon: 8.55, countryCode: 'CH' });
    for (const bad of ['', '?lat=91&lon=0', '?lat=abc&lon=1', '?lat=1']) expect(placeFromQuery(bad)).toBeNull();
  });
});

suite('chart scale', () => {
  it('uses round ticks that cover the data', () => {
    expect(niceScale([3, 11], 6)).toMatchObject({ min: 2, max: 12, ticks: [2, 4, 6, 8, 10, 12], digits: 0 });
    expect(niceScale([0, 0], 4).ticks).toEqual([0, 1, 2, 3, 4]);
    expect(niceScale([0, 100], 100).ticks).toEqual([0, 25, 50, 75, 100]);
    expect(niceScale([-12, -4], 6)).toMatchObject({ min: -12, max: -4 });
    const inches = niceScale([29.9, 29.95], 0.2);
    expect(inches.min).toBeLessThanOrEqual(29.9);
    expect(inches.digits).toBe(2);
  });
});

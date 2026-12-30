import type { Settings } from './settings';

type Value = number | null | undefined;
const NONE = '–';

const round = (n: number, digits = 0): string => {
  const text = n.toFixed(digits);
  return Number(text) === 0 ? (0).toFixed(digits) : text; // never "-0"
};

export const toTemp = (c: number, unit: Settings['temp']): number =>
  unit === 'f' ? (c * 9) / 5 + 32 : c;

const WIND = { kmh: [1, 'km/h'], mph: [0.621371, 'mph'], ms: [1 / 3.6, 'm/s'], kn: [0.539957, 'kn'] } as const;
const PRESSURE = { hpa: [1, 'hPa', 0], inhg: [0.02953, 'inHg', 2], mmhg: [0.750062, 'mmHg', 0] } as const;

export const toWind = (kmh: number, unit: Settings['wind']): number => kmh * WIND[unit][0];
export const windUnit = (unit: Settings['wind']): string => WIND[unit][1];
export const toPressure = (hpa: number, unit: Settings['pressure']): number => hpa * PRESSURE[unit][0];

/** Rounds an amount, but never lets a trace look like nothing. */
const amount = (n: number, digits: number, unit: string): string => {
  const smallest = 10 ** -digits;
  return n > 0 && n < smallest / 2 ? `<${smallest} ${unit}` : `${round(n, digits)} ${unit}`;
};

/** Formatters bound to one set of unit preferences. Inputs are always metric. */
export function createFormat(s: Settings) {
  const temp = (c: Value) => (c == null ? NONE : `${round(toTemp(c, s.temp))}°`);
  return {
    temp,
    /** A temperature difference: scaled, but not offset by 32. */
    tempDelta: (c: number) => `${round(s.temp === 'f' ? c * 1.8 : c, 1)}°`,
    wind: (kmh: Value) =>
      kmh == null ? NONE : `${round(toWind(kmh, s.wind))} ${WIND[s.wind][1]}`,
    pressure: (hpa: Value) =>
      hpa == null ? NONE : `${round(toPressure(hpa, s.pressure), PRESSURE[s.pressure][2])} ${PRESSURE[s.pressure][1]}`,
    precip: (mm: Value) =>
      mm == null ? NONE : s.precip === 'in' ? amount(mm / 25.4, 2, 'in') : amount(mm, 1, 'mm'),
    snow: (cm: Value) =>
      cm == null ? NONE : s.precip === 'in' ? amount(cm / 2.54, 1, 'in') : amount(cm, 1, 'cm'),
    distance: (m: Value) => {
      if (m == null) return NONE;
      const value = s.distance === 'mi' ? m / 1609.344 : m / 1000;
      return `${round(value, value < 9.95 ? 1 : 0)} ${s.distance}`;
    },
    height: (m: Value) =>
      m == null ? NONE : s.distance === 'mi' ? `${round(m * 3.28084, 1)} ft` : `${round(m, 1)} m`,
    percent: (n: Value) => (n == null ? NONE : `${round(n)}%`),
  };
}
export type Format = ReturnType<typeof createFormat>;

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = (deg: number): string => POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

const BEAUFORT: [number, string][] = [
  [2, 'Calm'], [6, 'Light air'], [12, 'Light breeze'], [20, 'Gentle breeze'], [29, 'Moderate breeze'],
  [39, 'Fresh breeze'], [50, 'Strong breeze'], [62, 'Near gale'], [75, 'Gale'], [89, 'Strong gale'],
  [103, 'Storm'], [118, 'Violent storm'],
];
export const beaufort = (kmh: number): { force: number; label: string } => {
  const force = BEAUFORT.findIndex(([limit]) => kmh < limit);
  return force === -1 ? { force: 12, label: 'Hurricane force' } : { force, label: BEAUFORT[force][1] };
};

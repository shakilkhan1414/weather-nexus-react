export interface Settings {
  temp: 'c' | 'f';
  wind: 'kmh' | 'mph' | 'ms' | 'kn';
  pressure: 'hpa' | 'inhg' | 'mmhg';
  precip: 'mm' | 'in';
  distance: 'km' | 'mi';
  clock: '24' | '12';
  theme: 'auto' | 'light' | 'dark';
  effects: 'on' | 'off';
}

export const SETTING_OPTIONS: {
  [K in keyof Settings]: { label: string; options: [Settings[K], string][] };
} = {
  temp: { label: 'Temperature', options: [['c', '°C'], ['f', '°F']] },
  wind: { label: 'Wind', options: [['kmh', 'km/h'], ['mph', 'mph'], ['ms', 'm/s'], ['kn', 'kn']] },
  pressure: { label: 'Pressure', options: [['hpa', 'hPa'], ['inhg', 'inHg'], ['mmhg', 'mmHg']] },
  precip: { label: 'Precipitation', options: [['mm', 'mm'], ['in', 'in']] },
  distance: { label: 'Distance', options: [['km', 'km'], ['mi', 'mi']] },
  clock: { label: 'Clock', options: [['24', '24-hour'], ['12', '12-hour']] },
  theme: { label: 'Theme', options: [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']] },
  effects: { label: 'Weather effects', options: [['on', 'On'], ['off', 'Off']] },
};

export function defaultSettings(locale: string): Settings {
  const us = /-US$/i.test(locale);
  const uk = /-GB$/i.test(locale);
  return {
    temp: us ? 'f' : 'c',
    wind: us || uk ? 'mph' : 'kmh',
    pressure: us ? 'inhg' : 'hpa',
    precip: us ? 'in' : 'mm',
    distance: us || uk ? 'mi' : 'km',
    clock: us ? '12' : '24',
    theme: 'auto',
    effects: 'on',
  };
}

/** Merges stored settings over the defaults, ignoring anything that is not a known option. */
export function sanitizeSettings(stored: unknown, defaults: Settings): Settings {
  const result: Record<string, string> = { ...defaults };
  if (stored && typeof stored === 'object') {
    for (const [key, { options }] of Object.entries(SETTING_OPTIONS)) {
      const value = (stored as Record<string, unknown>)[key];
      if (options.some(([option]) => option === value)) result[key] = value as string;
    }
  }
  return result as unknown as Settings;
}

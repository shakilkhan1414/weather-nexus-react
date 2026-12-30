import type {
  AirQuality, ClimateStats, Current, Day, Forecast, Hour, Marine, ModelDay, OfficialAlert, Place,
} from './types';

/** Every endpoint here is free, needs no API key and allows cross-origin requests. */
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
const MARINE = 'https://marine-api.open-meteo.com/v1/marine';
const US_ALERTS = 'https://api.weather.gov/alerts/active';
const RADAR = 'https://api.rainviewer.com/public/weather-maps.json';

type Params = Record<string, string | number | readonly (string | number)[]>;
type Series<K extends string> = Record<K, (number | null)[]> & { time: string[] };

const TIMEOUT_MS = 15_000;

async function getJson<T>(base: string, params: Params, signal?: AbortSignal): Promise<T> {
  const query = Object.entries(params).map(([k, v]) => `${k}=${[v].flat().map(encodeURIComponent).join(',')}`);
  const url = query.length ? `${base}?${query.join('&')}` : base;
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      timeout.aborted
        ? 'The weather service took too long to answer.'
        : 'Could not reach the weather service. Check your connection.',
    );
  }
  if (response.status === 429) throw new Error('Too many requests right now. Please wait a minute and retry.');
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { reason?: string } | null;
    throw new Error(body?.reason ?? `The weather service returned an error (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

const at = (p: Pick<Place, 'lat' | 'lon'>) => ({ latitude: p.lat, longitude: p.lon });
const num = (n: number | null | undefined): number => n ?? 0;

// ---------------------------------------------------------------- forecast

const CURRENT = [
  'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'is_day', 'precipitation', 'weather_code',
  'cloud_cover', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
] as const;
const HOURLY = [
  'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'precipitation_probability',
  'precipitation', 'snowfall', 'weather_code', 'pressure_msl', 'cloud_cover', 'visibility', 'wind_speed_10m',
  'wind_direction_10m', 'wind_gusts_10m', 'uv_index', 'is_day',
] as const;
const DAILY = [
  'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'apparent_temperature_max',
  'apparent_temperature_min', 'daylight_duration', 'sunshine_duration', 'uv_index_max', 'precipitation_sum',
  'snowfall_sum', 'precipitation_probability_max', 'wind_speed_10m_max', 'wind_gusts_10m_max',
  'wind_direction_10m_dominant',
] as const;

export interface RawForecast {
  timezone: string;
  utc_offset_seconds: number;
  elevation: number;
  current: Record<(typeof CURRENT)[number], number> & { time: string };
  minutely_15?: Series<'precipitation'>;
  hourly: Series<(typeof HOURLY)[number]>;
  daily: Series<(typeof DAILY)[number]> & { sunrise: string[]; sunset: string[] };
}

export function parseForecast(raw: RawForecast): Forecast {
  const c = raw.current;
  const h = raw.hourly;
  const d = raw.daily;
  const current: Current = {
    time: c.time,
    temp: c.temperature_2m,
    feels: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    isDay: c.is_day === 1,
    precip: c.precipitation,
    code: c.weather_code,
    cloud: c.cloud_cover,
    pressure: c.pressure_msl,
    wind: c.wind_speed_10m,
    windDir: c.wind_direction_10m,
    gust: c.wind_gusts_10m,
  };
  // The far end of the range can be empty until the next model run, so gaps are dropped, not zeroed.
  const hours = h.time.flatMap((time, i): Hour[] => {
    const temp = h.temperature_2m[i];
    const code = h.weather_code[i];
    if (temp == null || code == null) return [];
    return [{
      time,
      temp,
      code,
      feels: h.apparent_temperature[i] ?? temp,
      humidity: num(h.relative_humidity_2m[i]),
      dew: num(h.dew_point_2m[i]),
      pop: h.precipitation_probability[i],
      precip: num(h.precipitation[i]),
      snow: num(h.snowfall[i]),
      pressure: num(h.pressure_msl[i]),
      cloud: num(h.cloud_cover[i]),
      visibility: h.visibility[i],
      wind: num(h.wind_speed_10m[i]),
      windDir: num(h.wind_direction_10m[i]),
      gust: num(h.wind_gusts_10m[i]),
      uv: h.uv_index[i],
      isDay: h.is_day[i] === 1,
    }];
  });
  const days = d.time.flatMap((date, i): Day[] => {
    const max = d.temperature_2m_max[i];
    const min = d.temperature_2m_min[i];
    const code = d.weather_code[i];
    if (max == null || min == null || code == null) return [];
    return [{
      date,
      code,
      max,
      min,
      feelsMax: d.apparent_temperature_max[i] ?? max,
      feelsMin: d.apparent_temperature_min[i] ?? min,
      sunrise: d.sunrise[i],
      sunset: d.sunset[i],
      daylight: num(d.daylight_duration[i]),
      sunshine: num(d.sunshine_duration[i]),
      uv: d.uv_index_max[i],
      precip: num(d.precipitation_sum[i]),
      snow: num(d.snowfall_sum[i]),
      pop: d.precipitation_probability_max[i],
      wind: num(d.wind_speed_10m_max[i]),
      gust: num(d.wind_gusts_10m_max[i]),
      windDir: num(d.wind_direction_10m_dominant[i]),
    }];
  });
  return {
    timezone: raw.timezone,
    utcOffset: raw.utc_offset_seconds,
    elevation: raw.elevation,
    current,
    nowcast: (raw.minutely_15?.time ?? []).map((time, i) => ({
      time,
      precip: num(raw.minutely_15?.precipitation[i]),
    })),
    hours,
    days,
  };
}

export const fetchForecast = async (place: Place, signal?: AbortSignal): Promise<Forecast> =>
  parseForecast(
    await getJson<RawForecast>(FORECAST, {
      ...at(place),
      timezone: 'auto',
      forecast_days: 16,
      current: CURRENT,
      minutely_15: 'precipitation',
      forecast_minutely_15: 12,
      hourly: HOURLY,
      daily: [...DAILY, 'sunrise', 'sunset'],
    }, signal),
  );

export interface PlaceSnapshot { temp: number; code: number; isDay: boolean; high: number; low: number }

/** Current conditions for several places in a single request. */
export async function fetchSnapshots(places: Place[], signal?: AbortSignal): Promise<PlaceSnapshot[]> {
  type Raw = {
    current: { temperature_2m: number; weather_code: number; is_day: number };
    daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
  };
  const raw = await getJson<Raw | Raw[]>(FORECAST, {
    latitude: places.map((p) => p.lat),
    longitude: places.map((p) => p.lon),
    timezone: 'auto',
    forecast_days: 1,
    current: ['temperature_2m', 'weather_code', 'is_day'],
    daily: ['temperature_2m_max', 'temperature_2m_min'],
  }, signal);
  return [raw].flat().map((r) => ({
    temp: r.current.temperature_2m,
    code: r.current.weather_code,
    isDay: r.current.is_day === 1,
    high: r.daily.temperature_2m_max[0],
    low: r.daily.temperature_2m_min[0],
  }));
}

// ---------------------------------------------------------------- model comparison

export const MODELS = {
  ecmwf_ifs025: 'ECMWF',
  gfs_seamless: 'GFS (US)',
  icon_seamless: 'ICON (DE)',
  gem_seamless: 'GEM (CA)',
  meteofrance_seamless: 'Météo-France',
  ukmo_seamless: 'UK Met Office',
} as const;

const WET_DAY_MM = 1;

export function parseModels(daily: Record<string, (number | null)[]> & { time: unknown }): ModelDay[] {
  return (daily.time as string[]).flatMap((date, i): ModelDay[] => {
    const highs = Object.entries(MODELS).flatMap(([id, model]) => {
      const value = daily[`temperature_2m_max_${id}`]?.[i];
      return value == null ? [] : [{ model, value }];
    });
    if (highs.length < 2) return [];
    const values = highs.map((h) => h.value);
    return [{
      date,
      highs,
      mean: values.reduce((a, b) => a + b, 0) / values.length,
      spread: Math.max(...values) - Math.min(...values),
      wetModels: Object.keys(MODELS).filter((id) => num(daily[`precipitation_sum_${id}`]?.[i]) >= WET_DAY_MM).length,
    }];
  });
}

export const fetchModels = async (place: Place, signal?: AbortSignal): Promise<ModelDay[]> =>
  parseModels(
    (await getJson<{ daily: Parameters<typeof parseModels>[0] }>(FORECAST, {
      ...at(place),
      timezone: 'auto',
      forecast_days: 7,
      daily: ['temperature_2m_max', 'precipitation_sum'],
      models: Object.keys(MODELS),
    }, signal)).daily,
  );

// ---------------------------------------------------------------- air quality

const POLLUTANTS = {
  pm2_5: 'PM2.5', pm10: 'PM10', ozone: 'O₃', nitrogen_dioxide: 'NO₂', sulphur_dioxide: 'SO₂', carbon_monoxide: 'CO',
} as const;
const POLLEN = {
  alder_pollen: 'Alder', birch_pollen: 'Birch', grass_pollen: 'Grass',
  mugwort_pollen: 'Mugwort', olive_pollen: 'Olive', ragweed_pollen: 'Ragweed',
} as const;

export async function fetchAirQuality(place: Place, signal?: AbortSignal): Promise<AirQuality> {
  const { current } = await getJson<{ current: Record<string, number | null> }>(AIR, {
    ...at(place),
    timezone: 'auto',
    forecast_days: 1,
    current: ['us_aqi', 'european_aqi', ...Object.keys(POLLUTANTS), ...Object.keys(POLLEN)],
  }, signal);
  return {
    usAqi: current.us_aqi,
    euAqi: current.european_aqi,
    pollutants: Object.entries(POLLUTANTS).map(([key, label]) => ({ key, label, value: current[key] })),
    pollen: Object.entries(POLLEN).flatMap(([key, label]) => {
      const value = current[key];
      return value == null ? [] : [{ label, value }];
    }),
  };
}

// ---------------------------------------------------------------- climate context

const CLIMATE_YEARS = 10;
const CLIMATE_WINDOW = 3;

/** The week centred on today's date, for each of the past ten years. */
export function climateRanges(today: string): { start: string; end: string }[] {
  const [year, month, day] = today.split('-').map(Number);
  const iso = (y: number, offset: number) =>
    new Date(Date.UTC(y, month - 1, day + offset)).toISOString().slice(0, 10);
  return Array.from({ length: CLIMATE_YEARS }, (_, i) => ({
    start: iso(year - 1 - i, -CLIMATE_WINDOW),
    end: iso(year - 1 - i, CLIMATE_WINDOW),
  }));
}

type RawClimate = {
  daily: Series<'temperature_2m_max' | 'temperature_2m_min' | 'precipitation_sum'>;
};

export function parseClimate(raw: RawClimate[]): ClimateStats | null {
  const days = raw.flatMap(({ daily }) =>
    daily.time.flatMap((time, i) => {
      const high = daily.temperature_2m_max[i];
      const low = daily.temperature_2m_min[i];
      return high == null || low == null
        ? []
        : [{ year: Number(time.slice(0, 4)), high, low, wet: num(daily.precipitation_sum[i]) >= WET_DAY_MM }];
    }),
  );
  if (!days.length) return null;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const hottest = days.reduce((a, b) => (b.high > a.high ? b : a));
  const coldest = days.reduce((a, b) => (b.low < a.low ? b : a));
  return {
    years: raw.length,
    avgHigh: mean(days.map((d) => d.high)),
    avgLow: mean(days.map((d) => d.low)),
    recordHigh: { value: hottest.high, year: hottest.year },
    recordLow: { value: coldest.low, year: coldest.year },
    wetDayShare: days.filter((d) => d.wet).length / days.length,
  };
}

export async function fetchClimate(place: Place, today: string, signal?: AbortSignal): Promise<ClimateStats | null> {
  const ranges = climateRanges(today);
  return parseClimate(
    await getJson<RawClimate[]>(ARCHIVE, {
      latitude: ranges.map(() => place.lat),
      longitude: ranges.map(() => place.lon),
      start_date: ranges.map((r) => r.start),
      end_date: ranges.map((r) => r.end),
      daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
      timezone: 'auto',
    }, signal),
  );
}

// ---------------------------------------------------------------- marine, alerts, radar

/** Resolves to null for inland places. */
export async function fetchMarine(place: Place, signal?: AbortSignal): Promise<Marine | null> {
  const { current } = await getJson<{ current: Record<string, number | null> }>(MARINE, {
    ...at(place),
    timezone: 'auto',
    current: ['wave_height', 'wave_period', 'wave_direction', 'sea_surface_temperature'],
  }, signal);
  if (current.wave_height == null) return null;
  return {
    waveHeight: current.wave_height,
    wavePeriod: current.wave_period,
    waveDir: current.wave_direction,
    seaTemp: current.sea_surface_temperature,
  };
}

/** Official National Weather Service alerts. US only: other agencies offer no keyless browser API. */
export async function fetchUsAlerts(place: Place, signal?: AbortSignal): Promise<OfficialAlert[]> {
  type Raw = { features: { id: string; properties: Record<string, string | null> }[] };
  const { features } = await getJson<Raw>(US_ALERTS, { point: [place.lat, place.lon] }, signal);
  return features.map(({ id, properties: p }) => ({
    id,
    event: p.event ?? 'Weather alert',
    severity: p.severity ?? 'Unknown',
    headline: p.headline ?? '',
    description: p.description ?? '',
    instruction: p.instruction ?? '',
    sender: p.senderName ?? 'National Weather Service',
  }));
}

export interface RadarFrame { time: number; url: string }

export async function fetchRadar(signal?: AbortSignal): Promise<RadarFrame[]> {
  type Raw = { host: string; radar: { past: { time: number; path: string }[] } };
  const { host, radar } = await getJson<Raw>(RADAR, {}, signal);
  return radar.past.map(({ time, path }) => ({ time, url: `${host}${path}/256/{z}/{x}/{y}/2/1_1.png` }));
}

// ---------------------------------------------------------------- places

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  type Raw = {
    results?: {
      id: number; name: string; latitude: number; longitude: number;
      country?: string; country_code?: string; admin1?: string;
    }[];
  };
  const { results = [] } = await getJson<Raw>(GEOCODE, { name: query, count: 8, language: 'en', format: 'json' }, signal);
  return results.map((r) => ({
    id: String(r.id),
    name: r.name,
    region: r.admin1,
    country: r.country,
    countryCode: r.country_code,
    lat: r.latitude,
    lon: r.longitude,
  }));
}

/** Names a pair of coordinates. Falls back to a generic label, because the forecast works without one. */
export async function reverseGeocode(lat: number, lon: number): Promise<Place> {
  const place: Place = { id: `here:${lat},${lon}`, name: 'My location', lat, lon, isCurrent: true };
  try {
    const r = await getJson<Record<string, string | undefined>>(REVERSE, {
      latitude: lat, longitude: lon, localityLanguage: 'en',
    });
    return {
      ...place,
      name: r.city || r.locality || place.name,
      region: r.principalSubdivision,
      country: r.countryName,
      countryCode: r.countryCode,
    };
  } catch {
    return place;
  }
}

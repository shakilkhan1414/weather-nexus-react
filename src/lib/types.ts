export interface Place {
  id: string;
  name: string;
  region?: string;
  country?: string;
  countryCode?: string;
  lat: number;
  lon: number;
  /** True when the place came from the device's location. Never written to the URL. */
  isCurrent?: boolean;
}

/** All times are the place's own wall clock, e.g. "2026-12-30T16:00". All values are metric. */
export interface Current {
  time: string;
  temp: number;
  feels: number;
  humidity: number;
  isDay: boolean;
  precip: number;
  code: number;
  cloud: number;
  pressure: number;
  wind: number;
  windDir: number;
  gust: number;
}

export interface Hour {
  time: string;
  temp: number;
  feels: number;
  humidity: number;
  dew: number;
  pop: number | null;
  precip: number;
  snow: number;
  code: number;
  pressure: number;
  cloud: number;
  visibility: number | null;
  wind: number;
  windDir: number;
  gust: number;
  uv: number | null;
  isDay: boolean;
}

export interface Day {
  date: string;
  code: number;
  max: number;
  min: number;
  feelsMax: number;
  feelsMin: number;
  sunrise: string;
  sunset: string;
  daylight: number;
  sunshine: number;
  uv: number | null;
  precip: number;
  snow: number;
  pop: number | null;
  wind: number;
  gust: number;
  windDir: number;
}

export interface Forecast {
  timezone: string;
  utcOffset: number;
  elevation: number;
  current: Current;
  nowcast: { time: string; precip: number }[];
  hours: Hour[];
  days: Day[];
}

export interface AirQuality {
  usAqi: number | null;
  euAqi: number | null;
  pollutants: { key: string; label: string; value: number | null }[];
  /** Empty outside Europe, where no pollen model is available. */
  pollen: { label: string; value: number }[];
}

export interface ModelDay {
  date: string;
  highs: { model: string; value: number }[];
  mean: number;
  spread: number;
  wetModels: number;
}

export interface ClimateStats {
  years: number;
  avgHigh: number;
  avgLow: number;
  recordHigh: { value: number; year: number };
  recordLow: { value: number; year: number };
  wetDayShare: number;
}

export interface Marine {
  waveHeight: number;
  wavePeriod: number | null;
  waveDir: number | null;
  seaTemp: number | null;
}

export interface OfficialAlert {
  id: string;
  event: string;
  severity: string;
  headline: string;
  description: string;
  instruction: string;
  sender: string;
}

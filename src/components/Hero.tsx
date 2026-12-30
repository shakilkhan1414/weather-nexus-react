import { Droplets, Navigation, RefreshCw, Share2, Star, Thermometer, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSettings } from '../hooks/useSettings';
import { describeNowcast, summarize, upcomingDays, upcomingHours, whatToWear } from '../lib/insights';
import { formatDate, formatTime } from '../lib/time';
import type { Forecast, Place } from '../lib/types';
import { compass } from '../lib/units';
import { describe } from '../lib/wmo';
import { WeatherIcon } from './ui';

interface Props {
  place: Place;
  forecast: Forecast;
  now: string;
  updatedAt: number;
  clockMs: number;
  refreshing: boolean;
  saved: boolean;
  onToggleSaved: () => void;
  onRefresh: () => void;
  onShare: () => void;
}

export function Hero({ place, forecast, now, updatedAt, clockMs, refreshing, saved, onToggleSaved, onRefresh, onShare }: Props) {
  const { settings, fmt } = useSettings();
  const { current } = forecast;
  const today = upcomingDays(forecast.days, now)[0];
  const summary = summarize(forecast, now, fmt, settings.clock);
  const wear = whatToWear(current, upcomingHours(forecast.hours, now, 12));
  const minutes = Math.max(0, Math.floor((clockMs - updatedAt) / 60_000));
  const label = describe(current.code).label;

  return (
    <section aria-labelledby="place-name" className="card flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 id="place-name" className="text-2xl font-bold break-words sm:text-3xl">{place.name}</h1>
          <p className="text-mute">{[place.region, place.country].filter((s) => s && s !== place.name).join(', ')}</p>
          <p className="mt-1 text-sm text-mute">
            {formatDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}, {formatTime(now, settings.clock)} local time
          </p>
        </div>
        <div className="no-print flex gap-2">
          <button type="button" className="btn" aria-pressed={saved} aria-label="Save this place" onClick={onToggleSaved}>
            <Star size={18} aria-hidden fill={saved ? 'currentColor' : 'none'} className={saved ? 'text-accent' : ''} />
          </button>
          <button type="button" className="btn" aria-label="Share this forecast" onClick={onShare}><Share2 size={18} aria-hidden /></button>
          <SpeakButton text={`${place.name}. ${fmt.temp(current.temp)}. ${summary}`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <WeatherIcon code={current.code} isDay={current.isDay} size={92} />
        <div>
          <p className="text-7xl leading-none font-semibold sm:text-8xl">{fmt.temp(current.temp)}</p>
          <p className="mt-2 text-lg font-semibold">{label}</p>
        </div>
        <dl className="grid flex-1 basis-56 grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Fact icon={Thermometer} label="Feels like" value={fmt.temp(current.feels)} />
          <Fact icon={Thermometer} label="High / low" value={today ? `${fmt.temp(today.max)} / ${fmt.temp(today.min)}` : '–'} />
          <Fact icon={Navigation} label="Wind" value={`${fmt.wind(current.wind)} ${compass(current.windDir)}`} />
          <Fact icon={Droplets} label="Rain or snow today" value={fmt.percent(today?.pop)} />
        </dl>
      </div>

      <p className="text-lg text-pretty">{summary}</p>
      <Nowcast steps={forecast.nowcast} />
      <p className="text-sm text-mute"><strong className="text-ink">Wear:</strong> {wear.map((item, i) => (i ? item.toLowerCase() : item)).join(', ')}</p>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-sm text-mute">
        <span role="status">{refreshing ? 'Updating…' : `Updated ${minutes === 0 ? 'just now' : `${minutes} min ago`}`}</span>
        <button type="button" className="btn no-print" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw size={16} aria-hidden className={refreshing ? 'motion-safe:animate-spin' : ''} /> Refresh
        </button>
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Droplets; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-mute"><Icon size={14} aria-hidden className="shrink-0" /> {label}</dt>
      <dd className="text-base font-semibold">{value}</dd>
    </div>
  );
}

function Nowcast({ steps }: { steps: Forecast['nowcast'] }) {
  const { settings, fmt } = useSettings();
  if (!steps.length) return null;
  const peak = Math.max(...steps.map((s) => s.precip));
  return (
    <div className="rounded-2xl bg-well p-4">
      <p className="text-sm"><strong>Next 3 hours:</strong> {describeNowcast(steps, settings.clock)}</p>
      {peak >= 0.1 && (
        <>
          <div className="mt-3 flex h-14 items-end gap-0.5" role="img" aria-label={`Precipitation every 15 minutes, peaking at ${fmt.precip(peak)}`}>
            {steps.map((s) => (
              <div key={s.time} title={`${formatTime(s.time, settings.clock)}: ${fmt.precip(s.precip)}`} className="flex h-full flex-1 items-end justify-center">
                <div className="w-full max-w-6 rounded-t" style={{ height: `${Math.max(3, (s.precip / peak) * 100)}%`, background: s.precip >= 0.1 ? 'var(--series-2)' : 'var(--line)' }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-mute">
            <span>{formatTime(steps[0].time, settings.clock)}</span>
            <span>peak {fmt.precip(peak)} in 15 min</span>
            <span>{formatTime(steps[steps.length - 1].time, settings.clock)}</span>
          </div>
        </>
      )}
    </div>
  );
}

function SpeakButton({ text }: { text: string }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  if (!('speechSynthesis' in window)) return null;
  const toggle = () => {
    speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const speech = new SpeechSynthesisUtterance(text.replaceAll('°', ' degrees'));
    speech.lang = 'en';
    speech.onend = speech.onerror = () => setSpeaking(false);
    speechSynthesis.speak(speech);
    setSpeaking(true);
  };
  const Icon = speaking ? VolumeX : Volume2;
  return (
    <button type="button" className="btn" aria-label={speaking ? 'Stop reading' : 'Read the forecast aloud'} onClick={toggle}>
      <Icon size={18} aria-hidden />
    </button>
  );
}

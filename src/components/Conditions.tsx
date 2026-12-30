import { CloudSun, Droplets, Eye, Gauge, Moon, Navigation, Sun, Sunrise, Wind, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSettings } from '../hooks/useSettings';
import { moonPhase, nextMoon } from '../lib/astro';
import { pressureTrend, sunProgress, upcomingDays, upcomingHours, uvBand } from '../lib/insights';
import { formatDate, formatDuration, formatTime, placeNow } from '../lib/time';
import type { Forecast } from '../lib/types';
import { beaufort, compass } from '../lib/units';
import { Badge, Card, Meter } from './ui';

function Tile({ icon: Icon, label, value, children }: { icon: LucideIcon; label: string; value: string; children: ReactNode }) {
  return (
    <div className="card flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-mute"><Icon size={16} aria-hidden className="shrink-0 text-accent" /> {label}</h3>
      <p className="text-xl font-semibold sm:text-2xl">{value}</p>
      <div className="mt-auto grid gap-2 text-sm text-mute">{children}</div>
    </div>
  );
}

export function Conditions({ forecast, now }: { forecast: Forecast; now: string }) {
  const { fmt } = useSettings();
  const { current } = forecast;
  const hours = upcomingHours(forecast.hours, now, 6);
  const hour = hours[0];
  const today = upcomingDays(forecast.days, now)[0];
  const wind = beaufort(current.wind);
  const uv = hour?.uv ?? 0;
  const uvNow = uvBand(uv);
  return (
    <section aria-label="Current conditions" className="grid grid-cols-1 gap-4 min-[22rem]:grid-cols-2 md:grid-cols-3 lg:col-span-12 xl:grid-cols-6">
      <Tile icon={Wind} label="Wind" value={fmt.wind(current.wind)}>
        <span className="flex items-center gap-2">
          <Navigation size={16} aria-hidden className="text-accent" style={{ rotate: `${current.windDir + 135}deg` }} />
          From {compass(current.windDir)}, gusts {fmt.wind(current.gust)}
        </span>
        <span>Force {wind.force}, {wind.label.toLowerCase()}</span>
      </Tile>
      <Tile icon={Droplets} label="Humidity" value={fmt.percent(current.humidity)}>
        <Meter value={current.humidity} max={100} label={`Humidity ${fmt.percent(current.humidity)}`} />
        <span>Dew point {fmt.temp(hour?.dew)}</span>
      </Tile>
      <Tile icon={Gauge} label="Pressure" value={fmt.pressure(current.pressure)}>
        <span>{pressureTrend(hours)} over the next 3 hours</span>
      </Tile>
      <Tile icon={Eye} label="Visibility" value={fmt.distance(hour?.visibility)}>
        <span>{hour?.visibility == null ? 'No data' : hour.visibility >= 10_000 ? 'Clear view' : hour.visibility >= 4_000 ? 'Slightly hazy' : 'Poor'}</span>
      </Tile>
      <Tile icon={Sun} label="UV index" value={String(Math.round(uv))}>
        <Meter value={uv} max={11} tone={uvNow.tone} label={`UV index ${Math.round(uv)} of 11`} />
        <Badge tone={uvNow.tone}>{uvNow.label}</Badge>
        <span>Peak today {today?.uv == null ? '–' : Math.round(today.uv)}</span>
      </Tile>
      <Tile icon={CloudSun} label="Cloud cover" value={fmt.percent(current.cloud)}>
        <Meter value={current.cloud} max={100} label={`Cloud cover ${fmt.percent(current.cloud)}`} />
        <span>{today ? `${formatDuration(today.sunshine)} of sun today` : ''}</span>
      </Tile>
    </section>
  );
}

export function SunAndMoon({ forecast, now, clockMs, south }: { forecast: Forecast; now: string; clockMs: number; south: boolean }) {
  const { settings } = useSettings();
  const [today, tomorrow] = upcomingDays(forecast.days, now);
  if (!today) return null;
  const progress = sunProgress(today, now);
  const angle = Math.PI * (1 - (progress ?? 0));
  const moon = moonPhase(clockMs);
  const nextDate = (target: 0 | 180) =>
    formatDate(placeNow(forecast.utcOffset, nextMoon(target, clockMs)), { day: 'numeric', month: 'short' });
  const change = tomorrow ? Math.round((tomorrow.daylight - today.daylight) / 60) : 0;
  const polar = today.daylight <= 0 ? 'The sun stays down all day.' : today.daylight >= 86_400 ? 'The sun stays up all day.' : null;

  return (
    <Card title="Sun and moon" icon={Sunrise} deferred className="lg:col-span-4">
      <svg viewBox="0 0 240 122" className="mx-auto w-full max-w-80" role="img" aria-label={progress === null ? 'The sun is below the horizon' : `The sun is ${Math.round(progress * 100)}% of the way through the day`}>
        <path d="M20,108 A100,100 0 0 1 220,108" fill="none" stroke="var(--line)" strokeWidth={3} />
        {progress !== null && (
          <path d="M20,108 A100,100 0 0 1 220,108" pathLength={1} strokeDasharray={`${progress} 1`} fill="none" stroke="var(--series-1)" strokeWidth={3} />
        )}
        <line x1={4} x2={236} y1={108} y2={108} stroke="var(--line)" />
        {progress !== null && <circle cx={120 + 100 * Math.cos(angle)} cy={108 - 100 * Math.sin(angle)} r={9} fill="var(--warning)" stroke="var(--solid)" strokeWidth={2} />}
        <text x={120} y={84} textAnchor="middle" fontSize={20} fontWeight={600} fill="var(--ink)">{formatDuration(today.daylight)}</text>
        <text x={120} y={100} textAnchor="middle" fontSize={11} fill="var(--mute)">of daylight</text>
      </svg>
      {polar ? <p className="text-center text-sm">{polar}</p> : (
        <dl className="flex justify-between text-sm">
          <div><dt className="text-mute">Sunrise</dt><dd className="font-semibold">{formatTime(today.sunrise, settings.clock)}</dd></div>
          <div className="text-center"><dt className="text-mute">Tomorrow</dt><dd className="font-semibold">{change === 0 ? 'Same length' : `${Math.abs(change)} min ${change > 0 ? 'longer' : 'shorter'}`}</dd></div>
          <div className="text-right"><dt className="text-mute">Sunset</dt><dd className="font-semibold">{formatTime(today.sunset, settings.clock)}</dd></div>
        </dl>
      )}
      <div className="mt-4 flex items-center gap-4 border-t border-line pt-4">
        <MoonDisc elongation={moon.elongation} south={south} />
        <div className="text-sm">
          <p className="flex items-center gap-1.5 text-base font-semibold"><Moon size={14} aria-hidden /> {moon.name}</p>
          <p className="text-mute">{Math.round(moon.illumination * 100)}% lit</p>
          <p className="text-mute">Full {nextDate(180)}, new {nextDate(0)}</p>
        </div>
      </div>
    </Card>
  );
}

function MoonDisc({ elongation, south }: { elongation: number; south: boolean }) {
  const waxing = elongation < 180;
  const bulge = Math.cos((elongation * Math.PI) / 180) * 26;
  // The lit half is a semicircle. The terminator is half an ellipse that bulges to one side of it.
  const litRight = waxing !== south;
  const lit = `M28,2 A26,26 0 0 ${litRight ? 1 : 0} 28,54 A${Math.abs(bulge)},26 0 0 ${(bulge > 0) === litRight ? 0 : 1} 28,2Z`;
  return (
    <svg viewBox="0 0 56 56" className="size-16 shrink-0" aria-hidden>
      <circle cx={28} cy={28} r={26} fill="light-dark(#7e8aa3, #2b3550)" />
      <path d={lit} fill="light-dark(#fff6d8, #f4eccf)" />
      <circle cx={28} cy={28} r={26} fill="none" stroke="var(--line)" />
    </svg>
  );
}

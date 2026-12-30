import { Activity, ChartNoAxesCombined, History, Leaf, TriangleAlert, Waves } from 'lucide-react';
import { useNearViewport } from '../hooks/dom';
import { useQuery } from '../hooks/useQuery';
import { useSettings } from '../hooks/useSettings';
import { fetchAirQuality, fetchClimate, fetchMarine, fetchModels, fetchUsAlerts, MODELS } from '../lib/api';
import { advisories, agreement, aqiBand, rateActivities, upcomingDays, type Band } from '../lib/insights';
import { dayLabel, formatDate, formatTime } from '../lib/time';
import type { Forecast, Place } from '../lib/types';
import { compass } from '../lib/units';
import { Badge, Card, Meter, Pending } from './ui';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const placeKey = (p: Place) => `${p.lat},${p.lon}`;

export function Alerts({ place, forecast, now }: { place: Place; forecast: Forecast; now: string }) {
  const { fmt } = useSettings();
  const isUs = place.countryCode === 'US';
  const { data: official, error } = useQuery(isUs ? `alerts:${placeKey(place)}` : null, (s) => fetchUsAlerts(place, s), { staleMs: 5 * MINUTE });
  const derived = advisories(forecast, now, fmt);
  if (!official?.length && !derived.length && !error) return null;
  return (
    <section aria-label="Weather alerts" className="grid gap-3 lg:col-span-12">
      {error && <p role="alert" className="card text-sm">Official alerts could not be loaded. Check weather.gov directly.</p>}
      {official?.map((a) => (
        <details key={a.id} className="card border-l-4" style={{ borderLeftColor: 'var(--critical)' }}>
          <summary className="font-semibold">
            <TriangleAlert size={18} aria-hidden className="mr-2 inline" />
            {a.event} <span className="font-normal text-mute">({a.severity}, {a.sender})</span>
          </summary>
          <p className="mt-3 text-sm font-semibold">{a.headline}</p>
          <p className="mt-2 text-sm whitespace-pre-line">{a.description}</p>
          {a.instruction && <p className="mt-2 text-sm font-semibold whitespace-pre-line">{a.instruction}</p>}
        </details>
      ))}
      {derived.length > 0 && (
        <div className="card">
          <h2 className="flex items-center gap-2 text-base font-semibold"><TriangleAlert size={18} aria-hidden className="text-accent" /> Watch out for</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {derived.map((a) => (
              <li key={a.title}><Badge tone={a.level}>{a.title}</Badge><p className="text-sm text-mute">{a.detail}</p></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-mute">Worked out from the forecast. Not an official warning: follow your national weather service.</p>
        </div>
      )}
    </section>
  );
}

const pollenBand = (grains: number): Band['tone'] => (grains < 10 ? 'good' : grains < 50 ? 'warning' : 'serious');

export function AirQualityCard({ place }: { place: Place }) {
  const { data, error, refresh } = useQuery(`air:${placeKey(place)}`, (s) => fetchAirQuality(place, s), { staleMs: HOUR });
  const band = data?.usAqi == null ? null : aqiBand(data.usAqi);
  const pollen = data?.pollen.filter((p) => p.value >= 1) ?? [];
  return (
    <Card title="Air quality" icon={Leaf} className="lg:col-span-4">
      {!data ? <Pending error={error} onRetry={refresh} height="14rem" /> : (
        <>
          {band && data.usAqi != null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <p className="text-4xl font-semibold">{Math.round(data.usAqi)}</p>
                <Badge tone={band.tone}>{band.label}</Badge>
              </div>
              <div className="my-3"><Meter value={data.usAqi} max={300} tone={band.tone} label={`US air quality index ${Math.round(data.usAqi)}`} /></div>
              <p className="text-sm text-mute">{band.advice} US index{data.euAqi != null && `, European index ${Math.round(data.euAqi)}`}.</p>
            </>
          ) : <p className="text-sm text-mute">No air quality index for this place.</p>}
          <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
            {data.pollutants.map((p) => (
              <div key={p.key} className="rounded-xl bg-well px-3 py-2">
                <dt className="text-xs text-mute">{p.label}</dt>
                <dd className="font-semibold">{p.value == null ? '–' : Math.round(p.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-mute">Concentrations in µg/m³</p>
          {data.pollen.length > 0 && (
            <div className="mt-4 border-t border-line pt-3 text-sm">
              <h3 className="font-semibold">Pollen</h3>
              {pollen.length === 0 ? <p className="text-mute">Little or none right now.</p> : (
                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {pollen.map((p) => <li key={p.label}><Badge tone={pollenBand(p.value)}>{p.label} {Math.round(p.value)}/m³</Badge></li>)}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export function Activities({ forecast, now }: { forecast: Forecast; now: string }) {
  const { settings } = useSettings();
  const tone = (score: number): Band['tone'] => (score >= 70 ? 'good' : score >= 40 ? 'warning' : 'serious');
  return (
    <Card title="Good time for" icon={Activity} deferred className="lg:col-span-4">
      <ul className="grid gap-4">
        {rateActivities(forecast, now).map((a) => (
          <li key={a.name}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="font-semibold">{a.name}</span>
              <span className="text-sm text-mute">{a.score}/100</span>
            </div>
            <Meter value={a.score} max={100} tone={tone(a.score)} label={`${a.name}: ${a.score} out of 100`} />
            <p className="mt-1 text-sm text-mute">{a.bestTime ? `Best around ${formatTime(a.bestTime, settings.clock)}, ${a.reason}` : a.reason}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ModelAgreement({ place, now }: { place: Place; now: string }) {
  const { fmt } = useSettings();
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const { data, error, refresh } = useQuery(near ? `models:${placeKey(place)}` : null, (s) => fetchModels(place, s), { staleMs: 3 * HOUR });
  const today = now.slice(0, 10);
  const days = data?.filter((d) => d.date >= today) ?? [];
  const min = Math.min(...days.flatMap((d) => d.highs.map((h) => h.value)));
  const span = Math.max(1, Math.max(...days.flatMap((d) => d.highs.map((h) => h.value))) - min);
  return (
    <div ref={ref} className="grid lg:col-span-4">
      <Card title="Forecast confidence" icon={ChartNoAxesCombined} deferred>
        <p className="mb-3 text-sm text-mute">Daily highs from {Object.keys(MODELS).length} independent weather models. The closer the dots, the surer the forecast.</p>
        {!data ? <Pending error={error} onRetry={refresh} height="18rem" /> : (
          <ul className="grid gap-3">
            {days.map((d) => {
              const band = agreement(d.spread);
              return (
                <li key={d.date} className="grid grid-cols-[4.8rem_1fr_5.2rem] items-center gap-3 text-sm">
                  <span className="font-semibold">{dayLabel(d.date, today)}</span>
                  <span
                    role="img"
                    aria-label={`${d.highs.map((h) => `${h.model} ${fmt.temp(h.value)}`).join(', ')}. ${d.wetModels} of ${d.highs.length} models show rain.`}
                    title={d.highs.map((h) => `${h.model}: ${fmt.temp(h.value)}`).join('\n')}
                    className="relative mx-1.5 h-6"
                  >
                    <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                    {d.highs.map((h) => (
                      <span key={h.model} className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-solid" style={{ left: `${((h.value - min) / span) * 100}%`, background: 'var(--series-2)', borderColor: 'var(--solid)' }} />
                    ))}
                  </span>
                  <span>
                    <Badge tone={band.tone}>{band.label}</Badge>
                    <span className="block text-xs text-mute">±{fmt.tempDelta(d.spread / 2)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ClimateCard({ place, forecast, now }: { place: Place; forecast: Forecast; now: string }) {
  const { fmt } = useSettings();
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const date = now.slice(0, 10);
  const { data, error, loading, refresh } = useQuery(near ? `climate:${placeKey(place)}:${date}` : null, (s) => fetchClimate(place, date, s), { staleMs: 24 * HOUR });
  const today = upcomingDays(forecast.days, now)[0];
  const diff = data && today ? today.max - data.avgHigh : 0;
  return (
    <div ref={ref} className="grid lg:col-span-4">
      <Card title="Compared with normal" icon={History} deferred>
        {!data ? (!loading && !error && near ? <p className="text-sm text-mute">No history for this place.</p> : <Pending error={error} onRetry={refresh} height="14rem" />) : (
          <>
            <p className="text-lg text-pretty">
              {Math.abs(diff) < 1 ? 'Today’s high is about normal.' : <>Today’s high is <strong>{fmt.tempDelta(Math.abs(diff))} {diff > 0 ? 'warmer' : 'colder'}</strong> than normal.</>}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-mute">Usual high</dt><dd className="text-xl font-semibold">{fmt.temp(data.avgHigh)}</dd></div>
              <div><dt className="text-mute">Usual low</dt><dd className="text-xl font-semibold">{fmt.temp(data.avgLow)}</dd></div>
              <div><dt className="text-mute">Warmest</dt><dd className="text-xl font-semibold">{fmt.temp(data.recordHigh.value)} <span className="text-sm font-normal text-mute">{data.recordHigh.year}</span></dd></div>
              <div><dt className="text-mute">Coldest</dt><dd className="text-xl font-semibold">{fmt.temp(data.recordLow.value)} <span className="text-sm font-normal text-mute">{data.recordLow.year}</span></dd></div>
            </dl>
            <p className="mt-4 text-sm text-mute">
              {Math.round(data.wetDayShare * 100)}% of days are wet around {formatDate(date, { day: 'numeric', month: 'long' })}. Based on this week in the past {data.years} years.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

/** Renders nothing for inland places. */
export function MarineCard({ place }: { place: Place }) {
  const { fmt } = useSettings();
  const { data } = useQuery(`marine:${placeKey(place)}`, (s) => fetchMarine(place, s), { staleMs: HOUR });
  if (!data) return null;
  const facts: [string, string][] = [
    ['Wave height', fmt.height(data.waveHeight)],
    ['Wave period', data.wavePeriod == null ? '–' : `${data.wavePeriod.toFixed(1)} s`],
    ['Waves from', data.waveDir == null ? '–' : compass(data.waveDir)],
    ['Sea temperature', fmt.temp(data.seaTemp)],
  ];
  return (
    <Card title="At sea" icon={Waves} className="lg:col-span-12">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {facts.map(([term, value]) => <div key={term}><dt className="text-sm text-mute">{term}</dt><dd className="text-xl font-semibold">{value}</dd></div>)}
      </dl>
      <p className="mt-3 text-xs text-mute">Nearest sea point. Not suitable for navigation.</p>
    </Card>
  );
}

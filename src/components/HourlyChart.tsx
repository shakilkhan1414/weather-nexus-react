import { ChartLine } from 'lucide-react';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useWidth } from '../hooks/dom';
import { useSettings } from '../hooks/useSettings';
import { niceScale } from '../lib/chart';
import { upcomingHours } from '../lib/insights';
import type { Settings } from '../lib/settings';
import { dayLabel, formatTime } from '../lib/time';
import type { Forecast, Hour } from '../lib/types';
import { toPressure, toTemp, toWind, windUnit, type Format } from '../lib/units';
import { describe } from '../lib/wmo';
import { Card, Segmented, WeatherIcon } from './ui';

interface Series { label: string; color: string; value: (h: Hour) => number | null; text: (h: Hour) => string }
interface Metric { kind: 'line' | 'bar'; unit: string; series: Series[]; domain?: [number, number]; minSpan: number; fromZero?: boolean }
type MetricId = 'temp' | 'rain' | 'wind' | 'humidity' | 'uv' | 'pressure';

const TABS: [MetricId, string][] = [
  ['temp', 'Temperature'], ['rain', 'Rain'], ['wind', 'Wind'], ['humidity', 'Humidity'], ['uv', 'UV'], ['pressure', 'Pressure'],
];
const [ORANGE, BLUE, AQUA] = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'];

const metrics = (s: Settings, fmt: Format): Record<MetricId, Metric> => ({
  temp: {
    kind: 'line', unit: s.temp === 'f' ? '°F' : '°C', minSpan: 6,
    series: [
      { label: 'Temperature', color: ORANGE, value: (h) => toTemp(h.temp, s.temp), text: (h) => fmt.temp(h.temp) },
      { label: 'Feels like', color: BLUE, value: (h) => toTemp(h.feels, s.temp), text: (h) => fmt.temp(h.feels) },
    ],
  },
  rain: {
    kind: 'bar', unit: 'Chance of precipitation, %', minSpan: 100, domain: [0, 100],
    series: [{ label: 'Chance', color: BLUE, value: (h) => h.pop, text: (h) => `${fmt.percent(h.pop)}, ${h.snow > 0 ? `${fmt.snow(h.snow)} snow` : fmt.precip(h.precip)}` }],
  },
  wind: {
    kind: 'line', unit: windUnit(s.wind), minSpan: 10, fromZero: true,
    series: [
      { label: 'Wind', color: BLUE, value: (h) => toWind(h.wind, s.wind), text: (h) => fmt.wind(h.wind) },
      { label: 'Gusts', color: AQUA, value: (h) => toWind(h.gust, s.wind), text: (h) => fmt.wind(h.gust) },
    ],
  },
  humidity: {
    kind: 'line', unit: 'Relative humidity, %', minSpan: 100, domain: [0, 100],
    series: [{ label: 'Humidity', color: BLUE, value: (h) => h.humidity, text: (h) => fmt.percent(h.humidity) }],
  },
  uv: {
    kind: 'bar', unit: 'UV index', minSpan: 4, fromZero: true,
    series: [{ label: 'UV index', color: ORANGE, value: (h) => h.uv, text: (h) => (h.uv == null ? '–' : h.uv.toFixed(1)) }],
  },
  pressure: {
    kind: 'line', unit: { hpa: 'hPa', inhg: 'inHg', mmhg: 'mmHg' }[s.pressure], minSpan: s.pressure === 'inhg' ? 0.2 : 6,
    series: [{ label: 'Pressure', color: BLUE, value: (h) => toPressure(h.pressure, s.pressure), text: (h) => fmt.pressure(h.pressure) }],
  },
});

const HEIGHT = 230;
const PAD = { top: 16, right: 14, bottom: 26, left: 40 };

export function HourlyChart({ forecast, now }: { forecast: Forecast; now: string }) {
  const { settings, fmt } = useSettings();
  const [metricId, setMetricId] = useState<MetricId>('temp');
  const [range, setRange] = useState<'24' | '48'>('24');
  const [active, setActive] = useState<number | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>();

  const hours = upcomingHours(forecast.hours, now, Number(range) + 1);
  const metric = metrics(settings, fmt)[metricId];
  const values = metric.series.flatMap((s) => hours.map(s.value)).filter((v) => v !== null);
  const scale = niceScale(
    metric.domain ?? [metric.fromZero ? 0 : Math.min(...values), Math.max(...values)],
    metric.minSpan,
  );

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, hours.length);
  const x = (i: number) => PAD.left + band * (i + 0.5);
  const y = (v: number) => PAD.top + plotH * (1 - (v - scale.min) / (scale.max - scale.min));
  const every = [1, 2, 3, 4, 6, 8, 12].find((n) => n * band >= 52) ?? 24;
  const index = active === null ? null : Math.min(active, hours.length - 1);
  const shown = index === null ? null : hours[index];
  const today = now.slice(0, 10);

  const label = (h: Hour) => `${dayLabel(h.time.slice(0, 10), today)} ${formatTime(h.time, settings.clock)}`;
  const readout = (h: Hour) => `${label(h)}: ${describe(h.code).label}, ${metric.series.map((s) => `${s.label} ${s.text(h)}`).join(', ')}`;

  const onPointer = (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(hours.length - 1, Math.max(0, Math.floor((e.clientX - box.left - PAD.left) / band))));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = index ?? 0;
    const to = {
      ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, Home: 0, End: hours.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setActive(Math.min(hours.length - 1, Math.max(0, to)));
  };

  if (!hours.length) return null;
  return (
    <Card
      title="Hourly forecast"
      icon={ChartLine}
      className="lg:col-span-8"
      action={<Segmented label="Hours shown" options={[['24', '24 h'], ['48', '48 h']]} value={range} onChange={setRange} />}
    >
      <Segmented label="Measurement" options={TABS} value={metricId} onChange={setMetricId} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-mute">
        <span>{metric.unit}</span>
        {metric.series.length > 1 && (
          <ul className="flex gap-4">
            {metric.series.map((s) => (
              <li key={s.label} className="flex items-center gap-1.5">
                <span aria-hidden className="h-0.5 w-4 rounded" style={{ background: s.color }} /> {s.label}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={`${TABS.find(([id]) => id === metricId)![1]} by hour`}
        aria-valuemin={0}
        aria-valuemax={hours.length - 1}
        aria-valuenow={index ?? 0}
        aria-valuetext={readout(hours[index ?? 0])}
        className="relative mt-2 touch-pan-y rounded-lg select-none"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setActive((i) => i ?? 0); }}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        <svg width={width} height={HEIGHT} aria-hidden className="block">
          {width > 0 && (
            <>
              {scale.ticks.map((tick) => (
                <g key={tick}>
                  <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" />
                  <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} fill="var(--mute)" className="tabular-nums">
                    {tick.toFixed(scale.digits)}
                  </text>
                </g>
              ))}
              {hours.map((h, i) => {
                const midnight = h.time.endsWith('T00:00');
                return (
                  <g key={h.time}>
                    {midnight && <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--line)" />}
                    {i % every === 0 && (
                      <text x={x(i)} y={HEIGHT - 6} textAnchor="middle" fontSize={12} fill="var(--mute)">
                        {i === 0 ? 'Now' : formatTime(h.time, settings.clock)}
                      </text>
                    )}
                  </g>
                );
              })}
              {index !== null && <line x1={x(index)} x2={x(index)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--mute)" />}
              {metric.kind === 'bar'
                ? metric.series.map((s) => hours.map((h, i) => {
                    const top = y(s.value(h) ?? 0);
                    const w = Math.min(24, Math.max(2, band - 2));
                    const r = Math.min(4, w / 2, y(0) - top);
                    if (y(0) - top < 0.5) return null;
                    const left = x(i) - w / 2;
                    return (
                      <path
                        key={h.time}
                        d={`M${left},${y(0)}V${top + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y(0)}Z`}
                        fill={s.color}
                        opacity={index === null || index === i ? 1 : 0.55}
                      />
                    );
                  }))
                : metric.series.map((s) => (
                    <polyline
                      key={s.label}
                      points={hours.map((h, i) => `${x(i)},${y(s.value(h) ?? scale.min)}`).join(' ')}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  ))}
              {metric.kind === 'line' && index !== null && metric.series.map((s) => (
                <circle key={s.label} cx={x(index)} cy={y(s.value(hours[index]) ?? scale.min)} r={5} fill={s.color} stroke="var(--solid)" strokeWidth={2} />
              ))}
            </>
          )}
        </svg>
        {shown && index !== null && (
          <div
            className="pointer-events-none absolute top-1 z-10 w-44 rounded-xl border border-line bg-solid p-3 text-sm shadow-lg"
            style={{ left: Math.max(0, x(index) + 12 + 176 > width ? x(index) - 12 - 176 : x(index) + 12) }}
          >
            <p className="font-semibold">{label(shown)}</p>
            <p className="mb-1 flex items-center gap-1.5 text-mute"><WeatherIcon code={shown.code} isDay={shown.isDay} size={16} /> {describe(shown.code).label}</p>
            {metric.series.map((s) => (
              <p key={s.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-mute"><span aria-hidden className="h-0.5 w-3 rounded" style={{ background: s.color }} />{s.label}</span>
                <span className="text-right font-semibold">{s.text(shown)}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <ul aria-label="Conditions by hour" className="relative mt-2 h-14" style={{ marginInline: 0 }}>
        {width > 0 && hours.map((h, i) => i % every === 0 && (
          <li key={h.time} className="absolute flex -translate-x-1/2 flex-col items-center gap-0.5 text-xs font-semibold" style={{ left: x(i) }}>
            <WeatherIcon code={h.code} isDay={h.isDay} size={20} />
            <span className="sr-only">{label(h)}: {describe(h.code).label}</span>
            {fmt.temp(h.temp)}
          </li>
        ))}
      </ul>

      <details className="mt-2 text-sm">
        <summary className="w-fit rounded py-2 font-semibold text-accent">Show as table</summary>
        <div className="max-h-80 overflow-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label="Hourly forecast table">
          <table className="w-full min-w-[40rem] text-left tabular-nums">
            <thead className="sticky top-0 bg-solid">
              <tr>{['Time', 'Conditions', 'Temp', 'Feels', 'Rain', 'Wind', 'Gusts', 'Humidity', 'UV', 'Pressure'].map((t) => <th key={t} scope="col" className="px-3 py-2">{t}</th>)}</tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.time} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 font-semibold whitespace-nowrap">{label(h)}</th>
                  <td className="px-3 py-2">{describe(h.code).label}</td>
                  <td className="px-3 py-2">{fmt.temp(h.temp)}</td>
                  <td className="px-3 py-2">{fmt.temp(h.feels)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt.percent(h.pop)}, {fmt.precip(h.precip)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt.wind(h.wind)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt.wind(h.gust)}</td>
                  <td className="px-3 py-2">{fmt.percent(h.humidity)}</td>
                  <td className="px-3 py-2">{h.uv == null ? '–' : Math.round(h.uv)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmt.pressure(h.pressure)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

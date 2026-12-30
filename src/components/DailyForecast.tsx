import { CalendarDays, ChevronDown, Droplet } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../hooks/useSettings';
import { upcomingDays } from '../lib/insights';
import { dayLabel, formatDate, formatDuration, formatTime } from '../lib/time';
import type { Day, Forecast } from '../lib/types';
import { compass } from '../lib/units';
import { describe } from '../lib/wmo';
import { Card, Segmented, WeatherIcon } from './ui';

export function DailyForecast({ forecast, now }: { forecast: Forecast; now: string }) {
  const [range, setRange] = useState<'7' | '16'>('7');
  const [openDate, setOpenDate] = useState<string | null>(null);
  const all = upcomingDays(forecast.days, now);
  const days = all.slice(0, Number(range));
  const low = Math.min(...days.map((d) => d.min));
  const high = Math.max(...days.map((d) => d.max));

  return (
    <Card
      title={`${days.length}-day forecast`}
      icon={CalendarDays}
      className="lg:col-span-5"
      // The last day can be missing until the next model run, so the label shows the real count.
      action={all.length > 7 && <Segmented label="Days shown" options={[['7', '7 days'], ['16', `${all.length} days`]]} value={range} onChange={setRange} />}
    >
      <ul className="divide-y divide-line">
        {days.map((day) => (
          <DayRow
            key={day.date}
            day={day}
            today={now.slice(0, 10)}
            low={low}
            span={Math.max(1, high - low)}
            open={openDate === day.date}
            onToggle={() => setOpenDate(openDate === day.date ? null : day.date)}
          />
        ))}
      </ul>
      {range === '16' && <p className="mt-3 text-sm text-mute">Beyond about a week, treat the forecast as a trend, not a promise.</p>}
    </Card>
  );
}

function DayRow({ day, today, low, span, open, onToggle }: {
  day: Day; today: string; low: number; span: number; open: boolean; onToggle: () => void;
}) {
  const { settings, fmt } = useSettings();
  const { label } = describe(day.code);
  const details: [string, string][] = [
    ['Feels like', `${fmt.temp(day.feelsMax)} / ${fmt.temp(day.feelsMin)}`],
    [day.snow > 0 ? 'Rain and snow' : 'Rain', day.snow > 0 ? `${fmt.precip(day.precip)}, ${fmt.snow(day.snow)} snow` : fmt.precip(day.precip)],
    ['Wind', `${fmt.wind(day.wind)} ${compass(day.windDir)}`],
    ['Gusts', fmt.wind(day.gust)],
    ['UV index', day.uv == null ? '–' : String(Math.round(day.uv))],
    ['Sunshine', formatDuration(day.sunshine)],
    ['Sunrise', formatTime(day.sunrise, settings.clock)],
    ['Sunset', formatTime(day.sunset, settings.clock)],
  ];
  const panel = `day-${day.date}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={onToggle}
        className="grid min-h-13 w-full grid-cols-[5.2rem_3.6rem_2.4rem_1fr_2.4rem_1rem] items-center gap-2 rounded-lg py-2 text-left hover:bg-well"
      >
        <span>
          <span className="block font-semibold">{dayLabel(day.date, today)}</span>
          <span className="block text-xs text-mute">{formatDate(day.date, { day: 'numeric', month: 'short' })}</span>
        </span>
        <span className="flex flex-col items-center">
          <WeatherIcon code={day.code} size={22} />
          <span className="sr-only">{label}, chance of rain </span>
          <span className="flex items-center text-xs text-mute"><Droplet size={10} aria-hidden /> {fmt.percent(day.pop)}</span>
        </span>
        <span className="text-right text-mute tabular-nums"><span className="sr-only">Low </span>{fmt.temp(day.min)}</span>
        <span aria-hidden className="relative h-1.5 rounded-full bg-well">
          <span
            className="absolute inset-y-0 min-w-1.5 rounded-full bg-[linear-gradient(90deg,var(--series-2),var(--series-1))]"
            style={{ left: `${((day.min - low) / span) * 100}%`, right: `${100 - ((day.max - low) / span) * 100}%` }}
          />
        </span>
        <span className="font-semibold tabular-nums"><span className="sr-only">High </span>{fmt.temp(day.max)}</span>
        <ChevronDown size={16} aria-hidden className={`text-mute transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={panel} hidden={!open} className="pb-4">
        <p className="mb-2 text-sm font-semibold">{label}</p>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {details.map(([term, value]) => (
            <div key={term}><dt className="text-mute">{term}</dt><dd className="font-semibold">{value}</dd></div>
          ))}
        </dl>
      </div>
    </li>
  );
}

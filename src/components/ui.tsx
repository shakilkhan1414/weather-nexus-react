import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun, type LucideIcon,
} from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { Band } from '../lib/insights';
import { describe, type Sky } from '../lib/wmo';

const ICONS: Record<Sky, [day: LucideIcon, night: LucideIcon, color: string]> = {
  clear: [Sun, Moon, 'light-dark(#c77700, #ffc94d)'],
  partly: [CloudSun, CloudMoon, 'light-dark(#8a6a1f, #f3d58c)'],
  cloudy: [Cloud, Cloud, 'light-dark(#5b6b86, #b4c1d8)'],
  fog: [CloudFog, CloudFog, 'light-dark(#5b6b86, #b4c1d8)'],
  drizzle: [CloudDrizzle, CloudDrizzle, 'light-dark(#1b6fc9, #7cc0ff)'],
  rain: [CloudRain, CloudRain, 'light-dark(#1b5fc4, #5eaeff)'],
  snow: [CloudSnow, CloudSnow, 'light-dark(#2f7f9e, #bfe6ff)'],
  storm: [CloudLightning, CloudLightning, 'light-dark(#6a3fc4, #c0a2ff)'],
};

/** Decorative: always shown beside the condition's name. */
export function WeatherIcon({ code, isDay = true, size = 24 }: { code: number; isDay?: boolean; size?: number }) {
  const { sky } = describe(code);
  const [DayIcon, NightIcon, color] = ICONS[sky];
  const Icon = isDay ? DayIcon : NightIcon;
  const nightClear = !isDay && sky === 'clear';
  return (
    <Icon
      size={size}
      strokeWidth={1.6}
      aria-hidden
      className="shrink-0"
      style={{ color: nightClear ? 'light-dark(#4a5aa8, #cdd8ff)' : color }}
    />
  );
}

export function Card({ title, icon: Icon, action, className = '', deferred = false, children }: {
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  className?: string;
  deferred?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`card ${deferred ? 'deferred' : ''} ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={id} className="flex items-center gap-2 text-base font-semibold">
          <Icon size={18} aria-hidden className="text-accent" /> {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="segmented">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

/** Status is always written out. The colour only reinforces it. */
export function Badge({ tone, children }: { tone: Band['tone']; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: `var(--${tone})` }} />
      {children}
    </span>
  );
}

export function Meter({ value, max, tone, label }: { value: number; max: number; tone?: Band['tone']; label: string }) {
  const percent = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div role="img" aria-label={label} className="h-2 overflow-hidden rounded-full bg-well">
      <div className="h-full rounded-full" style={{ width: `${percent}%`, background: tone ? `var(--${tone})` : 'var(--series-2)' }} />
    </div>
  );
}

export function Pending({ error, onRetry, height = '8rem' }: { error?: string | null; onRetry?: () => void; height?: string }) {
  if (!error) return <div className="skeleton" style={{ height }} role="status" aria-label="Loading" />;
  return (
    <div role="alert" className="text-sm text-mute">
      <p>{error}</p>
      {onRetry && <button type="button" className="btn mt-3 text-sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

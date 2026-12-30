import { X } from 'lucide-react';
import { useQuery } from '../hooks/useQuery';
import { useSettings } from '../hooks/useSettings';
import { fetchSnapshots } from '../lib/api';
import { samePlace } from '../lib/storage';
import type { Place } from '../lib/types';
import { describe } from '../lib/wmo';
import { WeatherIcon } from './ui';

export function SavedPlaces({ places, current, onSelect, onRemove }: {
  places: Place[]; current: Place | null; onSelect: (p: Place) => void; onRemove: (p: Place) => void;
}) {
  const { fmt } = useSettings();
  const key = places.length ? `saved:${places.map((p) => `${p.lat},${p.lon}`).join('|')}` : null;
  const { data } = useQuery(key, (s) => fetchSnapshots(places, s), { staleMs: 15 * 60_000 });
  if (!places.length) return null;
  return (
    <nav aria-label="Saved places" className="lg:col-span-12">
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
        {places.map((place, i) => {
          const snap = data?.[i];
          const active = !!current && samePlace(place, current);
          return (
            <li key={place.id} className={`relative w-52 shrink-0 snap-start rounded-2xl border bg-card ${active ? 'border-accent' : 'border-line'}`}>
              <button type="button" aria-current={active ? 'true' : undefined} onClick={() => onSelect(place)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl p-3 pr-11 text-left">
                {snap ? <WeatherIcon code={snap.code} isDay={snap.isDay} size={28} /> : <span className="skeleton size-7" />}
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{place.name}</span>
                  <span className="block text-sm text-mute">
                    {snap ? <><strong className="text-ink">{fmt.temp(snap.temp)}</strong> {fmt.temp(snap.high)} / {fmt.temp(snap.low)}<span className="sr-only"> {describe(snap.code).label}</span></> : 'Loading'}
                  </span>
                </span>
              </button>
              <button type="button" aria-label={`Remove ${place.name}`} onClick={() => onRemove(place)} className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-mute hover:text-ink">
                <X size={16} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

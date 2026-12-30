import { Clock, LoaderCircle, MapPin, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { searchPlaces } from '../lib/api';
import type { Place } from '../lib/types';

interface Props { recents: Place[]; onSelect: (place: Place) => void }
interface Results { query: string; places: Place[]; error: string | null }

const DEBOUNCE_MS = 250;
const describePlace = (p: Place) => [p.region, p.country].filter(Boolean).join(', ');

export function SearchBox({ recents, onSelect }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<Results | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const query = text.trim();
  const searching = query.length >= 2;

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlaces(query, controller.signal);
        setResults({ query, places, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setResults({ query, places: [], error: (error as Error).message });
      }
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, searching]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog, [contenteditable]');
      if (e.key !== '/' || typing || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const ready = searching && results?.query === query;
  const options = searching ? (ready ? results.places : []) : recents;
  const showList = open && options.length > 0;
  const message = !open || !searching
    ? null
    : !ready ? 'Searching…' : (results.error ?? (results.places.length ? null : `No places found for “${query}”.`));

  const choose = (place: Place) => {
    onSelect(place);
    setText('');
    setOpen(false);
    setActive(-1);
    input.current?.blur();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (open) setOpen(false);
      else setText('');
      setActive(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const place = showList ? options[Math.max(active, 0)] : undefined;
      if (place && (active >= 0 || searching)) choose(place);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i === -1 && step === -1 ? options.length - 1 : (i + step + options.length) % options.length));
    }
  };

  return (
    <div
      role="search"
      className="relative w-full"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-card px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/40">
        <Search size={18} aria-hidden className="shrink-0 text-mute" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Search for a city or postcode"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Search city or postcode"
          className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-mute"
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {open && searching && !ready && <LoaderCircle size={18} aria-hidden className="text-mute motion-safe:animate-spin" />}
        {text ? (
          <button type="button" aria-label="Clear search" className="grid size-9 place-items-center rounded-lg text-mute hover:text-ink" onClick={() => { setText(''); input.current?.focus(); }}>
            <X size={18} aria-hidden />
          </button>
        ) : (
          <kbd aria-hidden className="hidden rounded-md border border-line px-2 py-0.5 text-xs text-mute lg:block">/</kbd>
        )}
      </div>

      <div className={`absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-line bg-solid p-2 shadow-xl ${showList || message ? '' : 'hidden'}`}>
        <p role="status" className={message ? 'px-3 py-2 text-sm text-mute' : 'sr-only'}>{message}</p>
        {showList && !searching && <p className="px-3 pt-1 pb-2 text-xs font-semibold text-mute">Recent</p>}
        <ul id={listId} role="listbox" aria-label="Places" className="max-h-[50dvh] overflow-y-auto">
          {showList && options.map((place, i) => (
            <li
              key={place.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${i === active ? 'bg-well' : ''}`}
              onPointerMove={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(place)}
            >
              {searching ? <MapPin size={16} aria-hidden className="shrink-0 text-accent" /> : <Clock size={16} aria-hidden className="shrink-0 text-mute" />}
              <span className="min-w-0">
                <span className="block truncate font-semibold">{place.name}</span>
                <span className="block truncate text-sm text-mute">{describePlace(place)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

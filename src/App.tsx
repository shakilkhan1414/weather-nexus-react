import { CloudSun, LocateFixed, Map as MapIcon, Settings as SettingsIcon } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Activities, AirQualityCard, Alerts, ClimateCard, MarineCard, ModelAgreement, placeKey } from './components/Insights';
import { Conditions, SunAndMoon } from './components/Conditions';
import { DailyForecast } from './components/DailyForecast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Hero } from './components/Hero';
import { HourlyChart } from './components/HourlyChart';
import { SavedPlaces } from './components/SavedPlaces';
import { SearchBox } from './components/SearchBox';
import { SettingsDialog } from './components/SettingsDialog';
import { SkyEffects } from './components/SkyEffects';
import { Card, Pending } from './components/ui';
import { useClock, useNearViewport } from './hooks/dom';
import { useQuery } from './hooks/useQuery';
import { useSettings } from './hooks/useSettings';
import { fetchForecast } from './lib/api';
import { currentPlace } from './lib/geolocation';
import { loadPlace, loadPlaces, placeFromQuery, placeToQuery, samePlace, save } from './lib/storage';
import { placeNow } from './lib/time';
import type { Forecast, Place } from './lib/types';
import { describe, type Sky } from './lib/wmo';

const Radar = lazy(() => import('./components/Radar'));
const FORECAST_STALE_MS = 10 * 60_000;
const MAX_RECENTS = 6;

const SUGGESTIONS: Place[] = [
  { id: '2657896', name: 'Zurich', country: 'Switzerland', countryCode: 'CH', lat: 47.36667, lon: 8.55 },
  { id: '2643743', name: 'London', country: 'United Kingdom', countryCode: 'GB', lat: 51.50853, lon: -0.12574 },
  { id: '5128581', name: 'New York', country: 'United States', countryCode: 'US', lat: 40.71427, lon: -74.00597 },
  { id: '1850147', name: 'Tokyo', country: 'Japan', countryCode: 'JP', lat: 35.6895, lon: 139.69171 },
  { id: '2147714', name: 'Sydney', country: 'Australia', countryCode: 'AU', lat: -33.86785, lon: 151.20732 },
];
const EMOJI: Record<Sky, string> = {
  clear: '☀️', partly: '⛅', cloudy: '☁️', fog: '🌫️', drizzle: '🌦️', rain: '🌧️', snow: '❄️', storm: '⛈️',
};

/** The address bar wins, but a matching stored place also knows its region and country. */
const initialPlace = (): Place | null => {
  const linked = placeFromQuery(location.search);
  const stored = loadPlace('place');
  return linked && !(stored && samePlace(stored, linked)) ? linked : stored;
};

export default function App() {
  const [place, setPlace] = useState<Place | null>(initialPlace);
  const [saved, setSaved] = useState(() => loadPlaces('saved'));
  const [recents, setRecents] = useState(() => loadPlaces('recents'));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { fmt } = useSettings();
  const clockMs = useClock();
  const { data, updatedAt, error, loading, refresh } = useQuery(
    place ? `forecast:${placeKey(place)}` : null,
    (signal) => fetchForecast(place!, signal),
    { staleMs: FORECAST_STALE_MS },
  );

  const select = useCallback((next: Place) => {
    setPlace(next);
    save('place', next);
    if (!next.isCurrent) {
      setRecents((list) => [next, ...list.filter((p) => !samePlace(p, next))].slice(0, MAX_RECENTS));
    }
    // The device's own location stays out of the address bar and browser history.
    history.pushState(null, '', next.isCurrent ? location.pathname : placeToQuery(next));
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => save('saved', saved), [saved]);
  useEffect(() => save('recents', recents), [recents]);
  useEffect(() => {
    const onPop = () => setPlace(initialPlace());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!place || !data) { document.title = 'Weather Nexus'; return; }
    const { label, sky } = describe(data.current.code);
    document.title = `${fmt.temp(data.current.temp)} ${label} in ${place.name} | Weather Nexus`;
    const icon = !data.current.isDay && sky === 'clear' ? '🌙' : EMOJI[sky];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${icon}</text></svg>`;
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }, [place, data, fmt]);

  const locate = async () => {
    setLocating(true);
    try {
      select(await currentPlace());
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const share = async () => {
    if (!place) return;
    const url = new URL(placeToQuery(place), location.origin + location.pathname).href;
    try {
      if (navigator.share) await navigator.share({ title: `Weather in ${place.name}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice('Link copied.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNotice('Could not share the link. Copy it from the address bar instead.');
    }
  };

  const isSaved = !!place && saved.some((p) => samePlace(p, place));
  const remove = (target: Place) => setSaved((list) => list.filter((p) => !samePlace(p, target)));

  return (
    <>
      <SkyEffects code={data?.current.code ?? 2} isDay={data?.current.isDay ?? true} />
      <a href="#main" className="btn btn-primary sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to forecast</a>
      <div className="mx-auto max-w-7xl px-4 pt-4 pb-10 sm:px-6">
        <header className="relative z-20 mb-4 grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[auto_1fr_auto] md:gap-6">
          <p className="flex items-center gap-2 text-xl font-bold"><CloudSun aria-hidden className="text-accent" /> Weather Nexus</p>
          <div className="order-last col-span-2 md:order-none md:col-span-1 md:mx-auto md:w-full md:max-w-xl"><SearchBox recents={recents} onSelect={select} /></div>
          <div className="flex gap-2">
            <button type="button" className="btn" aria-label="Use my location" onClick={locate} disabled={locating}>
              <LocateFixed size={18} aria-hidden className={locating ? 'motion-safe:animate-pulse' : ''} />
            </button>
            <button type="button" className="btn" aria-label="Settings" onClick={() => setSettingsOpen(true)}><SettingsIcon size={18} aria-hidden /></button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="grid gap-4 outline-none lg:grid-cols-12">
          <SavedPlaces places={saved} current={place} onSelect={select} onRemove={remove} />
          {!place && <Welcome locating={locating} onLocate={locate} onSelect={select} />}
          {place && !data && (loading ? <Skeleton name={place.name} /> : (
            <section className="card lg:col-span-12"><h1 className="mb-2 text-2xl font-bold">{place.name}</h1><Pending error={error ?? 'No forecast available.'} onRetry={refresh} /></section>
          ))}
          {place && data && updatedAt && (
            <ErrorBoundary key={placeKey(place)}>
              {error && <p role="alert" className="card text-sm lg:col-span-12">{error} Showing the last saved forecast.</p>}
              <Dashboard
                place={place} forecast={data} updatedAt={updatedAt} clockMs={Math.max(clockMs, updatedAt)} refreshing={loading} saved={isSaved}
                onToggleSaved={() => (isSaved ? remove(place) : setSaved((list) => [...list, place]))}
                onRefresh={refresh} onShare={share}
              />
            </ErrorBoundary>
          )}
        </main>
        <Footer />
      </div>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
        {notice && <p className="rounded-2xl border border-line bg-solid px-5 py-3 font-semibold shadow-xl">{notice}</p>}
      </div>
    </>
  );
}

interface DashboardProps {
  place: Place; forecast: Forecast; updatedAt: number; clockMs: number; refreshing: boolean; saved: boolean;
  onToggleSaved: () => void; onRefresh: () => void; onShare: () => void;
}

function Dashboard({ place, forecast, ...hero }: DashboardProps) {
  const now = placeNow(forecast.utcOffset, hero.clockMs);
  const [radarRef, radarNear] = useNearViewport<HTMLDivElement>();
  return (
    <>
      <Alerts place={place} forecast={forecast} now={now} />
      <div className="grid min-w-0 lg:col-span-7"><Hero place={place} forecast={forecast} now={now} {...hero} /></div>
      <DailyForecast forecast={forecast} now={now} />
      <HourlyChart forecast={forecast} now={now} />
      <AirQualityCard place={place} />
      <Conditions forecast={forecast} now={now} />
      <div ref={radarRef} className="grid min-w-0 lg:col-span-8">
        <Card title="Rain radar" icon={MapIcon}>
          {radarNear ? <Suspense fallback={<Pending height="24rem" />}><Radar place={place} utcOffset={forecast.utcOffset} /></Suspense> : <Pending height="24rem" />}
        </Card>
      </div>
      <ModelAgreement place={place} now={now} />
      <SunAndMoon forecast={forecast} now={now} clockMs={hero.clockMs} south={place.lat < 0} />
      <Activities forecast={forecast} now={now} />
      <ClimateCard place={place} forecast={forecast} now={now} />
      <MarineCard place={place} />
    </>
  );
}

function Welcome({ locating, onLocate, onSelect }: { locating: boolean; onLocate: () => void; onSelect: (p: Place) => void }) {
  return (
    <section className="card py-12 text-center lg:col-span-12">
      <h1 className="text-3xl font-bold text-balance sm:text-4xl">What’s the weather where you are?</h1>
      <p className="mx-auto mt-3 max-w-prose text-mute">Search for any place, or use your location. It is rounded to about a kilometre before it is sent to the weather services.</p>
      <button type="button" className="btn btn-primary mt-6" onClick={onLocate} disabled={locating}>
        <LocateFixed size={18} aria-hidden /> {locating ? 'Finding you…' : 'Use my location'}
      </button>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((p) => <li key={p.id}><button type="button" className="btn" onClick={() => onSelect(p)}>{p.name}</button></li>)}
      </ul>
    </section>
  );
}

function Skeleton({ name }: { name: string }) {
  return (
    <>
      <p role="status" className="sr-only">Loading the forecast for {name}</p>
      <div className="card skeleton h-[30rem] lg:col-span-7" />
      <div className="card skeleton h-[30rem] lg:col-span-5" />
      <div className="card skeleton h-96 lg:col-span-8" />
      <div className="card skeleton h-96 lg:col-span-4" />
    </>
  );
}

function Footer() {
  const link = 'text-accent underline underline-offset-2';
  return (
    <footer className="mt-8 text-center text-sm text-mute">
      <p>
        Weather data by <a className={link} href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). Air quality: CAMS via Open-Meteo.
        US alerts: <a className={link} href="https://www.weather.gov/">National Weather Service</a>.
        Place names: GeoNames and <a className={link} href="https://www.bigdatacloud.com/">BigDataCloud</a>.
      </p>
    </footer>
  );
}

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '../hooks/useQuery';
import { useSettings } from '../hooks/useSettings';
import { fetchRadar } from '../lib/api';
import { formatTime, placeNow } from '../lib/time';
import type { Place } from '../lib/types';
import { Pending } from './ui';

const FRAMES = 7; // the past hour, in ten-minute steps
const STEP_MS = 700;

export default function Radar({ place, utcOffset }: { place: Place; utcOffset: number }) {
  const { settings, isDark } = useSettings();
  const { data, error, refresh } = useQuery('radar', fetchRadar, { staleMs: 10 * 60_000 });
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const layers = useRef<L.TileLayer[]>([]);
  const [index, setIndex] = useState(FRAMES - 1);
  const [playing, setPlaying] = useState(false);
  const frames = data?.slice(-FRAMES);
  const shown = frames ? Math.min(index, frames.length - 1) : 0;

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      center: [place.lat, place.lon],
      zoom: 7,
      minZoom: 3,
      maxZoom: 11,
      scrollWheelZoom: false,
      dragging: !matchMedia('(pointer: coarse)').matches, // one finger scrolls the page, two move the map
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      className: 'base-tiles',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, radar <a href="https://www.rainviewer.com/">RainViewer</a>',
    }).addTo(instance);
    L.circleMarker([place.lat, place.lon], { radius: 7, color: '#ffffff', weight: 2, fillColor: '#dc3c3d', fillOpacity: 1 }).addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current);
    setMap(instance);
    return () => { observer.disconnect(); instance.remove(); setMap(null); };
  }, [place.lat, place.lon]);

  useEffect(() => {
    if (!map || !data) return;
    layers.current = data.slice(-FRAMES).map(({ url }) => L.tileLayer(url, { opacity: 0, maxNativeZoom: 7, zIndex: 5 }));
    return () => { layers.current.forEach((layer) => layer.remove()); layers.current = []; };
  }, [map, data]);

  // Frames join the map when first shown, so only viewers who press play download all of them.
  useEffect(() => {
    if (!map) return;
    layers.current.forEach((layer, i) => {
      if (i === shown && !map.hasLayer(layer)) layer.addTo(map);
      layer.setOpacity(i === shown ? 0.75 : 0);
    });
  }, [map, data, shown]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % FRAMES), STEP_MS);
    return () => clearInterval(timer);
  }, [playing]);

  return (
    <>
      <div className={isDark ? 'map-dark' : ''}>
        <div ref={container} role="region" aria-label={`Rain radar around ${place.name}`} className="h-80 sm:h-96" />
      </div>
      {!frames?.length ? <div className="mt-3"><Pending error={error} onRetry={refresh} height="2.75rem" /></div> : (
        <div className="mt-3 flex items-center gap-3">
          <button type="button" className="btn" aria-label={playing ? 'Pause radar' : 'Play radar'} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          </button>
          <input
            type="range"
            min={0}
            max={frames.length - 1}
            value={shown}
            aria-label="Radar time"
            aria-valuetext={formatTime(placeNow(utcOffset, frames[shown].time * 1000), settings.clock)}
            className="min-w-0 flex-1"
            onChange={(e) => { setPlaying(false); setIndex(Number(e.target.value)); }}
          />
          <span className="w-18 text-right text-sm font-semibold tabular-nums">{formatTime(placeNow(utcOffset, frames[shown].time * 1000), settings.clock)}</span>
        </div>
      )}
      <p className="mt-2 text-sm text-mute">Rain and snow over the past hour. Some regions have no radar coverage.</p>
    </>
  );
}

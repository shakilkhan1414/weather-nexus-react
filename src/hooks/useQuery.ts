import { useCallback, useEffect, useRef, useState } from 'react';
import { readCache, writeCache, type Cached } from '../lib/storage';

interface Options {
  /** How long a result counts as fresh. Stale data stays visible while it is refreshed. */
  staleMs: number;
}
interface State<T> { key: string | null; entry: Cached<T> | null; error: string | null; loading: boolean }

/**
 * Loads data for `key`, shows the cached copy first, and refreshes it when it is stale and the page
 * is visible or back online. A null key means "do not load".
 */
export function useQuery<T>(key: string | null, fetcher: (signal: AbortSignal) => Promise<T>, { staleMs }: Options) {
  const [state, setState] = useState<State<T>>({ key: null, entry: null, error: null, loading: false });
  const latestFetcher = useRef(fetcher);
  const refresher = useRef<() => void>(() => {});
  useEffect(() => { latestFetcher.current = fetcher; });

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    let entry = readCache<T>(key);
    let busy = false;
    let failedAt = 0;

    const run = async () => {
      if (busy) return;
      busy = true;
      setState({ key, entry, error: null, loading: true });
      try {
        entry = { data: await latestFetcher.current(controller.signal), at: Date.now() };
        if (controller.signal.aborted) return;
        writeCache(key, entry);
        setState({ key, entry, error: null, loading: false });
      } catch (error) {
        if (controller.signal.aborted) return;
        failedAt = Date.now();
        setState({ key, entry, error: error instanceof Error ? error.message : 'Something went wrong.', loading: false });
      } finally {
        busy = false;
      }
    };
    const runIfStale = () => {
      const stale = !entry || Date.now() - entry.at > staleMs;
      if (stale && document.visibilityState === 'visible' && Date.now() - failedAt > 60_000) void run();
    };
    const runWhenOnline = () => { failedAt = 0; runIfStale(); };

    refresher.current = () => void run();
    setState({ key, entry, error: null, loading: false });
    runIfStale();
    const timer = setInterval(runIfStale, 60_000);
    document.addEventListener('visibilitychange', runIfStale);
    window.addEventListener('online', runWhenOnline);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', runIfStale);
      window.removeEventListener('online', runWhenOnline);
    };
  }, [key, staleMs]);

  const refresh = useCallback(() => refresher.current(), []);
  const current = state.key === key;
  return {
    data: current ? (state.entry?.data ?? null) : null,
    updatedAt: current ? (state.entry?.at ?? null) : null,
    error: current ? state.error : null,
    /** True until the first answer for this key, whether that is data or an error. */
    loading: key !== null && (!current || state.loading),
    refresh,
  };
}

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defaultSettings, sanitizeSettings, type Settings } from '../lib/settings';
import { load, save } from '../lib/storage';
import { createFormat, type Format } from '../lib/units';

interface Value {
  settings: Settings;
  fmt: Format;
  isDark: boolean;
  update: (change: Partial<Settings>) => void;
}
const SettingsContext = createContext<Value | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(() => sanitizeSettings(load('settings'), defaultSettings(navigator.language)));
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const isDark = settings.theme === 'auto' ? systemDark : settings.theme === 'dark';

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  useEffect(() => save('settings', settings), [settings]);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0a0f1d' : '#e8eef8');
  }, [settings.theme, isDark]);

  const value = useMemo<Value>(
    () => ({
      settings,
      fmt: createFormat(settings),
      isDark,
      update: (change) => setSettings((s) => ({ ...s, ...change })),
    }),
    [settings, isDark],
  );
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): Value {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside SettingsProvider');
  return value;
}

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useSettings } from '../hooks/useSettings';
import { SETTING_OPTIONS, type Settings } from '../lib/settings';
import { Segmented } from './ui';

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { settings, update } = useSettings();

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.setAttribute('closedby', 'any');
    if ('closedBy' in HTMLDialogElement.prototype) return;
    // Safari has no closedby support yet, so close on backdrop clicks by hand.
    const onClick = (e: MouseEvent) => {
      if (e.target !== element) return;
      const r = element.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) element.close();
    };
    element.addEventListener('click', onClick);
    return () => element.removeEventListener('click', onClick);
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="settings-title" onClose={onClose}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="settings-title" className="text-xl font-bold">Settings</h2>
          <button type="button" className="btn" aria-label="Close settings" onClick={() => dialog.current?.close()}>
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="grid gap-4">
          {(Object.keys(SETTING_OPTIONS) as (keyof Settings)[]).map((key) => {
            const { label, options } = SETTING_OPTIONS[key];
            return (
              <div key={key} className="grid gap-1.5 sm:grid-cols-[9rem_1fr] sm:items-center">
                <span className="text-sm font-semibold">{label}</span>
                <Segmented
                  label={label}
                  options={options as readonly (readonly [string, string])[]}
                  value={settings[key]}
                  onChange={(value) => update({ [key]: value })}
                />
              </div>
            );
          })}
        </div>
        <p className="mt-5 text-sm text-mute">Settings and saved places are stored only in this browser.</p>
      </div>
    </dialog>
  );
}

import { useEffect, useRef } from 'react';
import { useSettings } from '../hooks/useSettings';
import { describe, type Sky } from '../lib/wmo';

type Effect = 'rain' | 'snow' | 'stars' | null;
const pickEffect = (sky: Sky, isDay: boolean, isDark: boolean): Effect => {
  if (sky === 'snow') return 'snow';
  if (sky === 'rain' || sky === 'drizzle' || sky === 'storm') return 'rain';
  return !isDay && isDark && (sky === 'clear' || sky === 'partly') ? 'stars' : null;
};

export function SkyEffects({ code, isDay }: { code: number; isDay: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { settings, isDark } = useSettings();
  const { sky } = describe(code);
  const effect = settings.effects === 'on' ? pickEffect(sky, isDay, isDark) : null;

  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    if (!element || !ctx || !effect) return;

    let frame = 0;
    let last = 0;
    let width = 0;
    let height = 0;
    const drops = Array.from({ length: effect === 'rain' ? 110 : 90 }, () => ({
      x: Math.random(), y: Math.random(), depth: 0.4 + Math.random() * 0.6, phase: Math.random() * 6.28,
    }));

    const draw = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000);
      last = time;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = ctx.fillStyle = isDark ? '#cfe3ff' : '#ffffff';
      for (const d of drops) {
        if (effect === 'stars') {
          ctx.globalAlpha = 0.25 + 0.45 * d.depth * (0.6 + 0.4 * Math.sin(time / 1400 + d.phase));
          ctx.fillRect(d.x * width, d.y * height * 0.7, d.depth * 2, d.depth * 2);
          continue;
        }
        d.y += dt * d.depth * (effect === 'rain' ? 1.1 : 0.09);
        if (d.y > 1) { d.y = -0.05; d.x = Math.random(); }
        ctx.beginPath();
        if (effect === 'rain') {
          ctx.globalAlpha = 0.28 * d.depth;
          ctx.moveTo(d.x * width, d.y * height);
          ctx.lineTo(d.x * width - 2, d.y * height + 18 * d.depth);
          ctx.stroke();
        } else {
          ctx.globalAlpha = 0.75 * d.depth;
          ctx.arc(d.x * width + Math.sin(time / 1500 + d.phase) * 14, d.y * height, d.depth * 2.6, 0, 6.29);
          ctx.fill();
        }
      }
      frame = requestAnimationFrame(draw);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
      if (motion.matches && document.visibilityState === 'visible') frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      const scale = Math.min(devicePixelRatio, 2);
      width = innerWidth;
      height = innerHeight;
      element.width = width * scale;
      element.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };
    resize();
    restart();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', restart);
    motion.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', restart);
      motion.removeEventListener('change', restart);
    };
  }, [effect, isDark]);

  return (
    <div aria-hidden className="sky" data-sky={sky} data-night={!isDay}>
      <canvas ref={canvas} className="size-full" />
    </div>
  );
}

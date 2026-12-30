export interface Scale { min: number; max: number; ticks: number[]; digits: number }

/** An axis with round tick values that covers the domain and at least `minSpan`. */
export function niceScale([low, high]: [number, number], minSpan: number, count = 4): Scale {
  const pad = Math.max(0, minSpan - (high - low)) / 2;
  // Never pad below zero for quantities that start there, such as wind speed.
  const from = low >= 0 && low - pad < 0 ? 0 : low - pad;
  const to = Math.max(high + pad, from + minSpan);
  const raw = (to - from) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = magnitude * ([1, 2, 2.5, 5, 10].find((m) => m * magnitude >= raw - 1e-9) ?? 10);
  const first = Math.floor(from / step + 1e-9);
  const last = Math.ceil(to / step - 1e-9);
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) + (Math.abs(step / magnitude - 2.5) < 1e-9 && magnitude <= 1 ? 1 : 0);
  return { min: first * step, max: last * step, ticks, digits };
}

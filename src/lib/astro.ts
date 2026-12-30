const RAD = Math.PI / 180;
const DAY = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const mod360 = (deg: number) => ((deg % 360) + 360) % 360;

/** Moon–Sun ecliptic elongation in degrees: 0 = new, 90 = first quarter, 180 = full. */
export function moonElongation(ms: number): number {
  const d = (ms - J2000) / DAY;
  const sunAnomaly = (357.529 + 0.98560028 * d) * RAD;
  const sunLon = 280.459 + 0.98564736 * d + 1.915 * Math.sin(sunAnomaly) + 0.02 * Math.sin(2 * sunAnomaly);
  const moonMean = 218.316 + 13.176396 * d;
  const moonAnomaly = (134.963 + 13.064993 * d) * RAD;
  const meanElongation = (297.85 + 12.190749 * d) * RAD;
  const moonLon =
    moonMean +
    6.289 * Math.sin(moonAnomaly) +
    1.274 * Math.sin(2 * meanElongation - moonAnomaly) +
    0.658 * Math.sin(2 * meanElongation) +
    0.214 * Math.sin(2 * moonAnomaly) -
    0.186 * Math.sin(sunAnomaly);
  return mod360(moonLon - sunLon);
}

const PHASES = [
  'New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
  'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent',
];

export function moonPhase(ms: number) {
  const elongation = moonElongation(ms);
  return {
    elongation,
    name: PHASES[Math.round(elongation / 45) % 8],
    illumination: (1 - Math.cos(elongation * RAD)) / 2,
  };
}

/** The next time the elongation reaches `target` degrees, to within about a minute. */
export function nextMoon(target: 0 | 180, from: number): number {
  const offset = (ms: number) => mod360(moonElongation(ms) - target);
  let t = from;
  while (offset(t + DAY / 4) >= offset(t)) t += DAY / 4;
  let [low, high] = [t, t + DAY / 4];
  while (high - low > 60_000) {
    const mid = (low + high) / 2;
    if (offset(mid) > 180) low = mid;
    else high = mid;
  }
  return high;
}

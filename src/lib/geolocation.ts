import { reverseGeocode } from './api';
import type { Place } from './types';

const MESSAGES: Record<number, string> = {
  1: 'Location access is blocked. Allow it in your browser, or search for a place.',
  2: 'Your location could not be found. Search for a place instead.',
  3: 'Finding your location took too long. Try again, or search for a place.',
};

/** The device's location, rounded to about 1 km so an exact address is never sent anywhere. */
export async function currentPlace(): Promise<Place> {
  if (!('geolocation' in navigator)) throw new Error('This browser cannot share its location.');
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, (e) => reject(new Error(MESSAGES[e.code])), {
      timeout: 10_000,
      maximumAge: 5 * 60_000,
    }),
  );
  const round = (n: number) => Math.round(n * 100) / 100;
  return reverseGeocode(round(coords.latitude), round(coords.longitude));
}

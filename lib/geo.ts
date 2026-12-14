export type Point = { lat: number; lng: number };

const ROAD_FACTOR = 1.25;
const AVERAGE_MPH = 38;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineMiles(from: Point, to: Point): number {
  const earthMiles = 3958.8;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthMiles * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function driveLeg(from: Point, to: Point): { miles: number; minutes: number } {
  const miles = haversineMiles(from, to) * ROAD_FACTOR;
  const minutes = Math.max(1, Math.round((miles / AVERAGE_MPH) * 60));
  return { miles, minutes };
}

export function driveMinutes(from: Point, to: Point): number {
  return driveLeg(from, to).minutes;
}

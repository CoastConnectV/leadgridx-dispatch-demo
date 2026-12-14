export const DEMO_NOW = 9 * 60 + 42;
export const DAY_START = 7 * 60;
export const DAY_END = 18 * 60;
export const SNAP = 15;
export const STORAGE_KEY = "leadgridx-demo-v1";

export const SHOP = {
  lat: 30.3614,
  lng: -87.1766,
  label: "Shop · 800 Gulf Breeze Pkwy",
};

export const CITIES = [
  "Pensacola",
  "Gulf Breeze",
  "Navarre",
  "Fort Walton Beach",
  "Destin",
] as const;

export type City = (typeof CITIES)[number];

export const CITY_POINT: Record<City, { lat: number; lng: number }> = {
  Pensacola: { lat: 30.4213, lng: -87.2169 },
  "Gulf Breeze": { lat: 30.3571, lng: -87.1639 },
  Navarre: { lat: 30.4016, lng: -86.8636 },
  "Fort Walton Beach": { lat: 30.4058, lng: -86.6188 },
  Destin: { lat: 30.3935, lng: -86.4958 },
};

export function pointNear(city: string, salt: string): { lat: number; lng: number } {
  const base = CITY_POINT[city as City] ?? { lat: SHOP.lat, lng: SHOP.lng };
  let hash = 0;
  for (const char of salt) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  const latJitter = ((hash % 80) - 40) * 0.00035;
  const lngJitter = (((hash >> 8) % 80) - 40) * 0.00045;
  return { lat: base.lat + latJitter, lng: base.lng + lngJitter };
}

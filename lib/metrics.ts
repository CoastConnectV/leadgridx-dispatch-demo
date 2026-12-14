import { SHOP } from "@/lib/constants";
import { optimizeOrder, routeMinutes } from "@/lib/routing";
import type { Job } from "@/lib/types";
import type { Point } from "@/lib/geo";

export type RouteOrigin = Point & { label: string };

export function routeOrigin(techId: string, jobs: Job[]): RouteOrigin {
  const active = jobs.find(
    (job) => job.techId === techId && (job.status === "on_site" || job.status === "en_route"),
  );
  if (active) {
    return {
      lat: active.lat,
      lng: active.lng,
      label: active.status === "on_site" ? `On site · ${active.customerName}` : `En route · ${active.customerName}`,
    };
  }
  return { lat: SHOP.lat, lng: SHOP.lng, label: SHOP.label };
}

export function techRoute(techId: string, jobs: Job[]) {
  const origin = routeOrigin(techId, jobs);
  const stops = jobs
    .filter((job) => job.techId === techId && job.status === "scheduled" && job.startMin !== null)
    .sort((a, b) => (a.startMin ?? 0) - (b.startMin ?? 0));
  const optimized = optimizeOrder(origin, stops);
  const bookedMin = routeMinutes(origin, stops);
  const optimizedMin = routeMinutes(origin, optimized);
  return {
    origin,
    stops,
    optimized,
    bookedMin,
    optimizedMin,
    savedMin: Math.max(0, bookedMin - optimizedMin),
  };
}

export function fleetDrive(jobs: Job[]) {
  const techIds = [...new Set(jobs.map((job) => job.techId).filter((id): id is string => Boolean(id)))];
  return techIds.map((techId) => ({ techId, ...techRoute(techId, jobs) }));
}

export function driveTimeSaved(jobs: Job[]): { savedMin: number; bookedMin: number; optimizedMin: number } {
  return fleetDrive(jobs).reduce(
    (total, route) => ({
      savedMin: total.savedMin + route.savedMin,
      bookedMin: total.bookedMin + route.bookedMin,
      optimizedMin: total.optimizedMin + route.optimizedMin,
    }),
    { savedMin: 0, bookedMin: 0, optimizedMin: 0 },
  );
}

import { driveMinutes } from "@/lib/geo";
import type { Point } from "@/lib/geo";

export function routeMinutes<T extends Point>(origin: Point, stops: T[]): number {
  let total = 0;
  let cursor = origin;
  for (const stop of stops) {
    total += driveMinutes(cursor, stop);
    cursor = stop;
  }
  return total;
}

function nearestNeighbor<T extends Point>(origin: Point, stops: T[]): T[] {
  const remaining = stops.slice();
  const ordered: T[] = [];
  let cursor = origin;
  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestMinutes = Number.POSITIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const minutes = driveMinutes(cursor, remaining[index]);
      if (minutes < bestMinutes) {
        bestMinutes = minutes;
        bestIndex = index;
      }
    }
    const [next] = remaining.splice(bestIndex, 1);
    ordered.push(next);
    cursor = next;
  }
  return ordered;
}

function twoOpt<T extends Point>(origin: Point, route: T[]): T[] {
  let best = route.slice();
  let bestCost = routeMinutes(origin, best);
  let improved = true;
  while (improved) {
    improved = false;
    for (let start = 0; start < best.length - 1; start += 1) {
      for (let end = start + 1; end < best.length; end += 1) {
        const candidate = best
          .slice(0, start)
          .concat(best.slice(start, end + 1).reverse(), best.slice(end + 1));
        const cost = routeMinutes(origin, candidate);
        if (cost + 0.01 < bestCost) {
          best = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
  }
  return best;
}

/** Nearest-neighbor construction, then 2-opt until the loop stops improving. */
export function optimizeOrder<T extends Point>(origin: Point, stops: T[]): T[] {
  if (stops.length < 2) return stops.slice();
  return twoOpt(origin, nearestNeighbor(origin, stops));
}

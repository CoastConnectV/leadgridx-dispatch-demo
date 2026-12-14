"use client";

import { RouteMap } from "@/components/route-map";
import { useDemo } from "@/lib/demo-store";
import { driveLeg } from "@/lib/geo";
import { formatTime } from "@/lib/format";
import { planRouteOrder } from "@/lib/assign";
import { fleetDrive, techRoute } from "@/lib/metrics";
import { useMemo, useState } from "react";

export function RoutesView() {
  const { state, techs, reorderRoute } = useDemo();
  const fleet = useMemo(() => fleetDrive(state.jobs), [state.jobs]);
  const ranked = fleet.slice().sort((a, b) => b.savedMin - a.savedMin);
  const [chosen, setChosen] = useState<string | null>(null);
  const activeId = chosen ?? ranked[0]?.techId ?? techs[0].id;
  const tech = techs.find((item) => item.id === activeId) ?? techs[0];
  const route = useMemo(() => techRoute(tech.id, state.jobs), [tech.id, state.jobs]);
  const preview = planRouteOrder(tech.id, state.jobs);
  const proposedStart = new Map((preview ?? []).map((update) => [update.jobId, update.startMin]));
  const legs = route.optimized.reduce<
    { cursor: { lat: number; lng: number }; items: { stop: (typeof route.optimized)[number]; miles: number; minutes: number }[] }
  >(
    (accumulator, stop) => {
      const leg = driveLeg(accumulator.cursor, stop);
      return {
        cursor: stop,
        items: [...accumulator.items, { stop, miles: leg.miles, minutes: leg.minutes }],
      };
    },
    { cursor: route.origin, items: [] },
  ).items;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-4xl text-gulf-deep">Routes</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Remaining stops, nearest-neighbor plus 2-opt, against the order they were booked. Pins are sample coordinates, not geocoded addresses. Tiles are OpenStreetMap.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {techs.map((item) => {
          const savings = fleet.find((entry) => entry.techId === item.id)?.savedMin ?? 0;
          const active = item.id === tech.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setChosen(item.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "text-white" : "bg-sand text-ink"}`}
              style={active ? { background: item.color } : undefined}
            >
              {item.first} · {savings} min
            </button>
          );
        })}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <RouteMap origin={route.origin} booked={route.stops} optimized={route.optimized} />
        <aside className="rounded-3xl border border-line bg-foam p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">{tech.name}</p>
          <p className="mt-2 font-display text-4xl text-gulf-deep">{route.savedMin} min</p>
          <p className="text-sm text-ink-soft">shorter than the booked order</p>
          <p className="mt-2 text-sm">
            Booked {route.bookedMin} min · optimized {route.optimizedMin} min
          </p>
          <p className="mt-1 text-xs text-ink-soft">Starting point: {route.origin.label}</p>
          <button
            type="button"
            data-testid="apply-route"
            disabled={!preview || preview.length === 0}
            onClick={() => void reorderRoute(tech.id)}
            className="mt-4 w-full rounded-full bg-gulf-deep px-3 py-2 text-sm font-semibold text-white disabled:opacity-45"
          >
            {!preview ? "Not enough open time" : preview.length === 0 ? "Already in drive order" : "Put the board in this order"}
          </button>
          <ol className="mt-4 space-y-3">
            {legs.length === 0 ? <li className="text-sm text-ink-soft">No remaining stops. Done and in-progress work stays put.</li> : null}
            {legs.map((leg, index) => {
              const start = proposedStart.get(leg.stop.id) ?? leg.stop.startMin;
              return (
                <li key={leg.stop.id} className="text-sm">
                  <p className="font-semibold">
                    {index + 1}. {leg.stop.customerName}
                  </p>
                  <p className="text-ink-soft">
                    {leg.stop.city}
                    {start != null ? ` · ${formatTime(start)}` : ""} · {leg.minutes} min, {leg.miles.toFixed(1)} mi from previous
                  </p>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-xs text-ink-soft">Solid gulf line is the optimized order. Dashed coral is the booked order.</p>
        </aside>
      </div>
    </div>
  );
}

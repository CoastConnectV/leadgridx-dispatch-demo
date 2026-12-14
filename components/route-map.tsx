"use client";

import type { Job } from "@/lib/types";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Origin = { lat: number; lng: number; label: string };

export function RouteMap({
  origin,
  booked,
  optimized,
}: {
  origin: Origin;
  booked: Job[];
  optimized: Job[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const signature = [
    origin.label,
    origin.lat.toFixed(4),
    origin.lng.toFixed(4),
    booked.map((job) => job.id).join(","),
    optimized.map((job) => `${job.id}:${job.lat.toFixed(3)}`).join(","),
  ].join("|");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const mapOrigin = origin;
    const bookedStops = booked;
    const optimizedStops = optimized;
    let active = true;
    let map: import("leaflet").Map | null = null;

    void (async () => {
      const imported = await import("leaflet");
      const L = imported.default;
      if (!active || !containerRef.current) return;
      const leafletMap = L.map(containerRef.current, { scrollWheelZoom: false });
      map = leafletMap;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 16,
      }).addTo(leafletMap);

      const originLatLng: [number, number] = [mapOrigin.lat, mapOrigin.lng];
      const bookedLine: [number, number][] = [originLatLng, ...bookedStops.map((job) => [job.lat, job.lng] as [number, number])];
      const optimizedLine: [number, number][] = [originLatLng, ...optimizedStops.map((job) => [job.lat, job.lng] as [number, number])];
      if (bookedStops.length > 0) {
        L.polyline(bookedLine, { color: "#c84832", weight: 3, dashArray: "7 8", opacity: 0.9 }).addTo(leafletMap);
      }
      if (optimizedStops.length > 0) {
        L.polyline(optimizedLine, { color: "#0e6e6b", weight: 5, opacity: 0.95 }).addTo(leafletMap);
      }

      const nowIcon = L.divIcon({
        className: "lgx-now",
        html: "<div>Now</div>",
        iconSize: [36, 28],
        iconAnchor: [18, 14],
      });
      L.marker(originLatLng, { icon: nowIcon, title: mapOrigin.label }).addTo(leafletMap);

      optimizedStops.forEach((job, index) => {
        const icon = L.divIcon({
          className: "lgx-pin",
          html: `<div style="background:#0e6e6b">${index + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([job.lat, job.lng], { icon, title: job.customerName }).addTo(leafletMap);
      });

      const points = [originLatLng, ...optimizedStops.map((job) => [job.lat, job.lng] as [number, number]), ...bookedStops.map((job) => [job.lat, job.lng] as [number, number])];
      if (points.length > 1) leafletMap.fitBounds(L.latLngBounds(points), { padding: [32, 32] });
      else leafletMap.setView(originLatLng, 12);
      leafletMap.invalidateSize();
      if (!active) leafletMap.remove();
    })();

    return () => {
      active = false;
      map?.remove();
    };
  }, [signature, origin, booked, optimized]);

  return <div ref={containerRef} className="h-[340px] overflow-hidden rounded-3xl border border-line lg:h-[560px]" data-testid="route-map" />;
}

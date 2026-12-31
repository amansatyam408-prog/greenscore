"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

const INDIA: Leaflet.LatLngTuple = [22.9, 80.5];

/** Leaflet needs `window`, so it's loaded in the browser after the first render. */
export function useLeafletMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<{ L: typeof Leaflet; map: Leaflet.Map } | null>(null);

  useEffect(() => {
    let map: Leaflet.Map | undefined;
    let isCancelled = false;

    import("leaflet").then(({ default: L }) => {
      if (isCancelled || !containerRef.current) return;
      map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(INDIA, 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        referrerPolicy: "strict-origin-when-cross-origin",
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      setInstance({ L, map });
    });

    return () => {
      isCancelled = true;
      map?.remove();
      setInstance(null);
    };
  }, []);

  return { containerRef, instance };
}

export function createPinIcon(L: typeof Leaflet) {
  return L.divIcon({
    className: "",
    iconSize: [32, 42],
    iconAnchor: [16, 41],
    html: '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true"><path d="M16 41C16 41 30 25.5 30 15.5A14 14 0 1 0 2 15.5C2 25.5 16 41 16 41Z" fill="#083d2a" stroke="#fff" stroke-width="2"/><circle cx="16" cy="15.5" r="5.5" fill="#f5a81c"/></svg>',
  });
}

export function createGroupIcon(L: typeof Leaflet, count: number) {
  return L.divIcon({
    className: "",
    iconSize: [40, 40],
    html: `<span class="flex size-10 items-center justify-center rounded-full border-2 border-white bg-leaf-deep text-base font-bold text-marigold">${count}</span>`,
  });
}

/** `isolate` keeps Leaflet's high z-indexes from covering the page navigation. */
export const mapClass = "isolate w-full rounded-control border border-line bg-leaf-soft";

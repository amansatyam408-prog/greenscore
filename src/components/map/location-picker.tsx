"use client";

import { LocateFixed } from "lucide-react";
import type { Marker } from "leaflet";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { LocationSource } from "@/lib/evidence";
import { formatDistance, type Coordinates } from "@/lib/geo";
import { createPinIcon, mapClass, useLeafletMap } from "./use-leaflet-map";

export type Pin = Coordinates & { source: LocationSource; accuracy: number | null };

const POOR_ACCURACY_METRES = 200;
const CLOSE_ZOOM = 17;

const GEOLOCATION_ERRORS: Record<number, string> = {
  1: "Location access is blocked. Allow it in your browser, or tap the map instead.",
  2: "Your phone couldn't find its location. Tap the map instead.",
  3: "Finding your location took too long. Try again, or tap the map instead.",
};

function describePin(pin: Pin | null): string {
  if (!pin) return "Tap the map to place a pin, then drag it to adjust.";
  if (pin.source === "photo") return "Placed using the location saved in your photo.";
  if (pin.source === "map") return "Pin placed. Drag it to adjust.";

  const accuracy = formatDistance(pin.accuracy ?? 0);
  return (pin.accuracy ?? 0) > POOR_ACCURACY_METRES
    ? `This is only accurate to ${accuracy}. Drag the pin to the right place.`
    : `Placed using your location, accurate to ${accuracy}.`;
}

export function LocationPicker({
  pin,
  onChange,
  error,
}: {
  pin: Pin | null;
  onChange: (pin: Pin) => void;
  error?: string;
}) {
  const { containerRef, instance } = useLeafletMap();
  const markerRef = useRef<Marker | null>(null);
  const initialPin = useRef(pin);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string>();

  const placeOnMap = useEffectEvent((latitude: number, longitude: number) => {
    setLocationError(undefined);
    onChange({ latitude, longitude, source: "map", accuracy: null });
  });

  useEffect(() => {
    if (!instance) return;
    const { map } = instance;
    map.on("click", ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      placeOnMap(lat, lng);
    });
    map.on("keypress", ({ originalEvent }) => {
      if (originalEvent.key !== "Enter") return;
      const { lat, lng } = map.getCenter().wrap();
      placeOnMap(lat, lng);
    });
    return () => {
      markerRef.current = null;
    };
  }, [instance]);

  useEffect(() => {
    if (!instance || !pin) return;
    const { L, map } = instance;
    const position: [number, number] = [pin.latitude, pin.longitude];

    if (markerRef.current) {
      markerRef.current.setLatLng(position);
    } else {
      const marker = L.marker(position, {
        draggable: true,
        icon: createPinIcon(L),
        keyboard: false,
      });
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLatLng().wrap();
        placeOnMap(lat, lng);
      });
      markerRef.current = marker.addTo(map);
    }
    // Someone who tapped the map is already looking at the right place.
    if (pin.source !== "map" || pin === initialPin.current) map.setView(position, CLOSE_ZOOM);
  }, [instance, pin]);

  function locate() {
    if (!navigator.geolocation) {
      setLocationError("This browser can't share your location. Tap the map instead.");
      return;
    }
    setIsLocating(true);
    setLocationError(undefined);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        onChange({
          latitude: coords.latitude,
          longitude: coords.longitude,
          source: "device",
          accuracy: Math.round(coords.accuracy),
        });
      },
      ({ code }) => {
        setIsLocating(false);
        setLocationError(GEOLOCATION_ERRORS[code] ?? GEOLOCATION_ERRORS[2]);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  // The form error is about a missing pin, so it no longer applies once there is one.
  const problem = locationError ?? (pin ? undefined : error);

  return (
    <div role="group" aria-labelledby="map-label" aria-describedby="map-status">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span id="map-label" className="font-semibold">
          Mark the place
        </span>
        <Button type="button" variant="outline" onClick={locate} disabled={isLocating}>
          <LocateFixed className="size-5" aria-hidden="true" />
          {isLocating ? "Finding you" : "Use my location"}
        </Button>
      </div>
      <div
        ref={containerRef}
        className={`${mapClass} h-72`}
        aria-label="Map. Use the arrow keys to move and Enter to place the pin in the centre."
      />
      <p id="map-status" aria-live="polite" className="mt-1.5 text-sm text-muted">
        {problem ? <span className="font-medium text-clay">{problem}</span> : describePin(pin)}
      </p>
      <input type="hidden" name="latitude" value={pin?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={pin?.longitude ?? ""} />
      <input type="hidden" name="locationSource" value={pin?.source ?? ""} />
      <input type="hidden" name="locationAccuracy" value={pin?.accuracy ?? ""} />
    </div>
  );
}

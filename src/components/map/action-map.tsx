"use client";

import type * as Leaflet from "leaflet";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ACTION_TYPE_DETAILS, type ActionType } from "@/lib/action-types";
import { formatDate } from "@/lib/dates";
import type { Coordinates } from "@/lib/geo";
import { groupNearby } from "@/lib/group-points";
import { createGroupIcon, createPinIcon, mapClass, useLeafletMap } from "./use-leaflet-map";

export type MapPoint = Coordinates & {
  id: string;
  type: ActionType;
  locationName: string;
  occurredOn: string;
};

const GROUP_RADIUS = 36;
const FIT_OPTIONS = { padding: [48, 48] as [number, number], maxZoom: 16 };

const toLatLng = (point: MapPoint): [number, number] => [point.latitude, point.longitude];
const describe = (point: MapPoint) =>
  `${ACTION_TYPE_DETAILS[point.type].label}, ${point.locationName}, ${formatDate(point.occurredOn)}`;

export function ActionMap({
  points,
  label,
  linkToActions = false,
  className = "h-72",
}: {
  points: MapPoint[];
  label: string;
  linkToActions?: boolean;
  className?: string;
}) {
  const { containerRef, instance } = useLeafletMap();
  const router = useRouter();

  useEffect(() => {
    if (!instance || points.length === 0) return;
    const { L, map } = instance;
    const layer = L.layerGroup().addTo(map);
    const openAction = (point: MapPoint) => router.push(`/actions/${point.id}`);

    function createList(group: MapPoint[]) {
      const list = document.createElement("div");
      list.className = "grid max-h-48 justify-items-start gap-2 overflow-y-auto text-base";
      for (const point of group) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "text-left font-semibold text-leaf hover:underline";
        button.textContent = describe(point);
        button.addEventListener("click", () => openAction(point));
        list.append(button);
      }
      return list;
    }

    function openGroup(group: MapPoint[], marker: Leaflet.Marker) {
      const bounds = L.latLngBounds(group.map(toLatLng));
      const zoom = Math.min(map.getBoundsZoom(bounds), map.getMaxZoom());
      // Actions at one place stay together however far you zoom in, so those are listed.
      if (bounds.getNorthEast().equals(bounds.getSouthWest()) || zoom <= map.getZoom()) {
        marker.bindPopup(createList(group)).openPopup();
      } else {
        map.fitBounds(bounds, FIT_OPTIONS);
      }
    }

    function drawMarkers() {
      layer.clearLayers();
      const groups = groupNearby(points, (point) => map.project(toLatLng(point)), GROUP_RADIUS);

      for (const group of groups) {
        const [first] = group;
        if (!first) continue;
        const title = group.length > 1 ? `${group.length} actions nearby` : describe(first);
        const marker = L.marker(toLatLng(first), {
          icon: group.length > 1 ? createGroupIcon(L, group.length) : createPinIcon(L),
          title,
          alt: title,
          interactive: linkToActions,
          keyboard: linkToActions,
        });

        if (linkToActions) {
          const open = () => (group.length > 1 ? openGroup(group, marker) : openAction(first));
          marker.on("click", open);
          marker.on("keypress", ({ originalEvent }) => {
            if (originalEvent.key === "Enter") open();
          });
        }
        marker.addTo(layer);
      }
    }

    map.fitBounds(L.latLngBounds(points.map(toLatLng)), { ...FIT_OPTIONS, animate: false });
    drawMarkers();
    map.on("zoomend", drawMarkers);
    return () => {
      map.off("zoomend", drawMarkers);
      layer.remove();
    };
  }, [instance, points, linkToActions, router]);

  return <div ref={containerRef} className={`${mapClass} ${className}`} aria-label={label} />;
}

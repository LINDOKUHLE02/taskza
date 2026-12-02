/**
 * The map itself (Leaflet + OpenStreetMap). Loaded only in the browser by TaskLiveMap.
 * Shows the pickup, the drop-off, the route between them and, when known, the tasker's live position.
 */

"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import type { LatLng } from "@/lib/geo";

type Props = {
  pickup: LatLng | null;
  dropoff: LatLng | null;
  tasker: LatLng | null;
  /** Full route from pickup to drop-off (grey, dashed). */
  route: LatLng[] | null;
  /** The leg the tasker is currently driving (green, solid). */
  leg: LatLng[] | null;
};

const pin = (letter: string, bg: string) =>
  L.divIcon({
    className: "",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div class="flex h-[34px] w-[34px] items-center justify-center rounded-full border-[3px] border-white text-sm font-bold text-white shadow-lg" style="background:${bg}">${letter}</div>`,
  });

const taskerIcon = L.divIcon({
  className: "",
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  html: `<div class="relative flex h-11 w-11 items-center justify-center">
           <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-60"></span>
           <span class="relative inline-flex h-5 w-5 rounded-full border-[3px] border-white bg-blue-600 shadow-lg"></span>
         </div>`,
});

const toTuple = (p: LatLng): [number, number] => [p.lat, p.lng];

export default function TaskMap({ pickup, dropoff, tasker, route, leg }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{ pickup?: L.Marker; dropoff?: L.Marker; tasker?: L.Marker; route?: L.Polyline; leg?: L.Polyline }>({});
  const fittedRef = useRef(false);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView([-26.2, 28.05], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 100);
    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = {};
      fittedRef.current = false;
    };
  }, []);

  // Keep markers and lines in step with the data.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layers = layersRef.current;

    const setMarker = (key: "pickup" | "dropoff" | "tasker", point: LatLng | null, icon: L.DivIcon, label: string) => {
      const existing = layers[key];
      if (!point) {
        existing?.remove();
        layers[key] = undefined;
        return;
      }
      if (existing) existing.setLatLng(toTuple(point));
      else layers[key] = L.marker(toTuple(point), { icon, title: label, keyboard: false }).bindTooltip(label).addTo(map);
    };

    setMarker("pickup", pickup, pin("A", "#059669"), "Pickup");
    setMarker("dropoff", dropoff, pin("B", "#14243B"), "Drop-off");
    setMarker("tasker", tasker, taskerIcon, "Tasker");

    const setLine = (key: "route" | "leg", points: LatLng[] | null, style: L.PolylineOptions) => {
      layers[key]?.remove();
      layers[key] = undefined;
      if (points && points.length > 1) layers[key] = L.polyline(points.map(toTuple), style).addTo(map);
    };
    setLine("route", route, { color: "#94A3B8", weight: 5, opacity: 0.9, dashArray: "8 10" });
    setLine("leg", leg, { color: "#059669", weight: 6, opacity: 0.95 });

    // Fit the view once when the places are first known. After that the person stays in control.
    if (!fittedRef.current) {
      const points = [pickup, dropoff, tasker].filter(Boolean) as LatLng[];
      if (points.length > 0) {
        map.fitBounds(L.latLngBounds(points.map(toTuple)), { padding: [48, 48], maxZoom: 16 });
        fittedRef.current = true;
      }
    }
  }, [pickup, dropoff, tasker, route, leg]);

  const recenter = () => {
    const map = mapRef.current;
    const points = [pickup, dropoff, tasker].filter(Boolean) as LatLng[];
    if (map && points.length > 0) map.fitBounds(L.latLngBounds(points.map(toTuple)), { padding: [48, 48], maxZoom: 16 });
  };

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" role="application" aria-label="Map showing the pickup, drop-off and route" />
      <button
        type="button"
        onClick={recenter}
        className="absolute bottom-4 right-4 z-[500] rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#14243B] shadow-lg transition hover:bg-gray-50"
      >
        Re-center
      </button>
    </div>
  );
}

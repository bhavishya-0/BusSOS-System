"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type LType from "leaflet";
import { Layers } from "lucide-react";

export interface MapBus {
  id: string;
  busNumber: string;
  status: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  route?: { routeNumber: string; name: string } | null;
}

export interface MapRoute {
  id: string;
  routeNumber: string;
  name: string;
  coordinates: Array<{ lat: number; lng: number }>;
}

export interface MapIncident {
  id: string;
  code: string;
  category: string;
  severity: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
  locationLabel: string;
}

export function DarkFleetMap({
  buses,
  routes,
  incidents,
  selectedIncidentId,
  onSelectIncident,
}: {
  buses: MapBus[];
  routes: MapRoute[];
  incidents: MapIncident[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const layerGroupRef = useRef<LType.LayerGroup | null>(null);
  const [schematicMode, setSchematicMode] = useState(false);

  useEffect(() => {
    if (schematicMode || !containerRef.current || mapRef.current) return;
    let mounted = true;

    (async () => {
      const L = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [37.7793, -122.4194],
        zoom: 13,
        zoomControl: true,
      });

      const tileUrl =
        process.env.NEXT_PUBLIC_MAP_TILE_URL ||
        "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

      const tileLayer = L.tileLayer(tileUrl, {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        maxZoom: 19,
      });

      tileLayer.on("tileerror", () => {
        // Fallback smoothly if tiles are blocked offline
      });

      tileLayer.addTo(map);
      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    })();

    return () => {
      mounted = false;
      mapRef.current?.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [schematicMode]);

  useEffect(() => {
    if (schematicMode || !mapRef.current || !layerGroupRef.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      const group = layerGroupRef.current;
      if (!group) return;
      group.clearLayers();

      // Routes
      for (const r of routes) {
        if (Array.isArray(r.coordinates) && r.coordinates.length >= 2) {
          const latlngs = r.coordinates.map((c) => [c.lat, c.lng] as [number, number]);
          L.polyline(latlngs, {
            color: "#38BDF8",
            weight: 3,
            opacity: 0.55,
            dashArray: "6 6",
          })
            .bindPopup(`<strong>${r.routeNumber}</strong><br/>${r.name}`)
            .addTo(group);
        }
      }

      // Buses
      for (const b of buses) {
        const color =
          b.status === "EMERGENCY"
            ? "#FF4D5A"
            : b.status === "BREAKDOWN" || b.status === "DELAYED"
            ? "#FBBF24"
            : "#38BDF8";

        L.circleMarker([b.latitude, b.longitude], {
          radius: 7,
          color: "#F8FAFC",
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>${b.busNumber}</strong> (${b.status})<br/>Route: ${
              b.route?.routeNumber || "N/A"
            }<br/>Speed: ${b.speedKmh} km/h`
          )
          .addTo(group);
      }

      // Incidents
      for (const inc of incidents) {
        if (inc.latitude == null || inc.longitude == null) continue;
        const isCritical = inc.severity === "CRITICAL";
        const isSelected = inc.id === selectedIncidentId;

        const marker = L.circleMarker([inc.latitude, inc.longitude], {
          radius: isSelected ? 12 : isCritical ? 10 : 8,
          color: isSelected ? "#F8FAFC" : isCritical ? "#FF4D5A" : "#FBBF24",
          weight: isSelected ? 3 : 2,
          fillColor: isCritical ? "#E63946" : "#FBBF24",
          fillOpacity: 0.85,
        });

        marker.on("click", () => onSelectIncident(inc.id));
        marker
          .bindPopup(
            `<strong>${inc.code}</strong> (${inc.severity})<br/>${inc.category}<br/>${inc.locationLabel}<br/>Status: ${inc.status}`
          )
          .addTo(group);
      }
    })();
  }, [buses, incidents, onSelectIncident, routes, schematicMode, selectedIncidentId]);

  return (
    <div className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-[#253244] bg-[#07090D]">
      <button
        onClick={() => setSchematicMode((v) => !v)}
        className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-lg border border-[#253244] bg-[#111824]/95 px-2.5 py-1.5 text-[11px] font-medium text-[#F8FAFC] shadow-lg hover:border-[#38BDF8]"
      >
        <Layers className="h-3.5 w-3.5 text-[#38BDF8]" />
        {schematicMode ? "Leaflet Geo Map" : "Tactical Radar View"}
      </button>

      {schematicMode ? (
        <div className="relative h-full w-full bg-[#07090D] p-4">
          <div className="absolute inset-0 bg-tech-grid opacity-50" />
          <svg viewBox="0 0 600 340" className="relative z-10 h-full w-full">
            {routes.map((r, rIdx) => {
              if (!Array.isArray(r.coordinates) || r.coordinates.length < 2) return null;
              const pts = r.coordinates
                .map((c) => {
                  const x = ((c.lng + 122.47) / 0.09) * 560 + 20;
                  const y = ((37.81 - c.lat) / 0.06) * 300 + 20;
                  return `${x},${y}`;
                })
                .join(" ");
              return (
                <polyline
                  key={r.id}
                  points={pts}
                  fill="none"
                  stroke={rIdx % 2 === 0 ? "#38BDF8" : "#FBBF24"}
                  strokeOpacity="0.5"
                  strokeWidth="2.5"
                  strokeDasharray="5 5"
                />
              );
            })}

            {buses.map((b) => {
              const x = ((b.longitude + 122.47) / 0.09) * 560 + 20;
              const y = ((37.81 - b.latitude) / 0.06) * 300 + 20;
              return (
                <g key={b.id} transform={`translate(${x}, ${y})`}>
                  <rect x="-7" y="-7" width="14" height="14" rx="4" fill="#182231" stroke="#38BDF8" strokeWidth="1.5" />
                  <text y="18" textAnchor="middle" fill="#A1AAB8" fontSize="9" fontFamily="monospace">
                    {b.busNumber}
                  </text>
                </g>
              );
            })}

            {incidents.map((inc) => {
              if (inc.latitude == null || inc.longitude == null) return null;
              const x = ((inc.longitude + 122.47) / 0.09) * 560 + 20;
              const y = ((37.81 - inc.latitude) / 0.06) * 300 + 20;
              const critical = inc.severity === "CRITICAL";
              return (
                <g
                  key={inc.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onSelectIncident(inc.id)}
                  className="cursor-pointer"
                >
                  <circle r="14" fill={critical ? "#E63946" : "#FBBF24"} fillOpacity="0.22" />
                  <circle
                    r="6"
                    fill={critical ? "#FF4D5A" : "#FBBF24"}
                    stroke={inc.id === selectedIncidentId ? "#F8FAFC" : "#07090D"}
                    strokeWidth="2"
                  />
                  <text y="-11" textAnchor="middle" fill="#F8FAFC" fontSize="9" fontFamily="monospace">
                    {inc.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div ref={containerRef} className="h-full w-full" />
      )}

      {/* Map Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-xl border border-[#253244] bg-[#0B1018]/90 px-3 py-1.5 text-[10px] font-mono text-[#A1AAB8] backdrop-blur-md">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#FF4D5A]" /> Critical SOS</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#FBBF24]" /> High/Warning</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#38BDF8]" /> Active Bus</span>
      </div>
    </div>
  );
}

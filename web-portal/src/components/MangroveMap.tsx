"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MangroveZoneTelemetry } from "@/lib/telemetry";

interface MangroveMapProps {
  zones: MangroveZoneTelemetry[];
}

export default function MangroveMap({ zones }: MangroveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [10.7285, 122.5835],
      zoom: 14,
      scrollWheelZoom: true,
    });

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles Â© Esri â€” Source: Esri, Maxar, Earthstar Geographics",
        maxZoom: 19,
      }
    ).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layerGroup = L.layerGroup().addTo(map);

    zones.forEach((zone) => {
      const color = zone.encroachment_alert
        ? "#ef4444"
        : zone.mean_ndvi >= 0.7
        ? "#10b981"
        : "#34d399";

      const circle = L.circle([zone.center.lat, zone.center.lon], {
        radius: Math.sqrt(zone.area_ha) * 58,
        color,
        fillColor: color,
        fillOpacity: 0.35,
        weight: 2,
      });

      circle.bindPopup(`
        <div style="font-family: system-ui, sans-serif; min-width: 190px;">
          <div style="font-weight: 700; font-size: 13px; margin-bottom: 4px;">
            ${zone.zone_id} â€” ${zone.barangay}
          </div>
          <div style="font-size: 12px; line-height: 1.5;">
            <b>Area:</b> ${zone.area_ha.toFixed(2)} ha<br/>
            <b>NDVI / NDRE:</b> ${zone.mean_ndvi.toFixed(4)} / ${zone.mean_ndre.toFixed(4)}<br/>
            <b>AGB:</b> ${zone.agb_t_per_ha.toFixed(2)} t/ha<br/>
            <b>Sequestered COâ‚‚e:</b> ${zone.sequestered_co2e_tons.toLocaleString()} t<br/>
            <b>Change:</b> ${zone.net_canopy_change_pct > 0 ? "+" : ""}${zone.net_canopy_change_pct}%
          </div>
        </div>
      `);

      circle.addTo(layerGroup);
    });

    return () => {
      map.removeLayer(layerGroup);
    };
  }, [zones]);

  return (
    <div
      ref={containerRef}
      className="h-[440px] w-full rounded-xl border border-slate-800 overflow-hidden"
    />
  );
}

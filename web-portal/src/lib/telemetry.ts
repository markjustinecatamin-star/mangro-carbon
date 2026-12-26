export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface MangroveZoneTelemetry {
  zone_id: string;
  barangay: string;
  center: GeoPoint;
  area_ha: number;
  mean_ndvi: number;
  mean_ndre: number;
  agb_t_per_ha: number;
  sequestered_co2e_tons: number;
  net_canopy_change_pct: number;
  encroachment_alert: boolean;
  alert_reason: string | null;
}

export interface TelemetryReport {
  project: string;
  study_area: string;
  source_mode: "GEE_LIVE" | "OFFLINE_FALLBACK";
  dataset_id: string;
  observation_window_start: string;
  observation_window_end: string;
  generated_at_utc: string;
  total_area_ha: number;
  total_agb_tons: number;
  total_sequestered_co2e_tons: number;
  mean_ndvi: number;
  mean_ndre: number;
  zero_net_loss_verified: boolean;
  encroachment_alert_count: number;
  zones: MangroveZoneTelemetry[];
}

export const FALLBACK_TELEMETRY: TelemetryReport = {
  project: "Project MANGRO-CARBON",
  study_area: "Jaro Floodway & Brgy. Hinactacan / Brgy. Bito-on Delta, Iloilo City",
  source_mode: "OFFLINE_FALLBACK",
  dataset_id: "COPERNICUS/S2_SR_HARMONIZED",
  observation_window_start: "2026-09-01",
  observation_window_end: "2026-12-20",
  generated_at_utc: "2026-12-26T23:00:06.666047Z",
  total_area_ha: 42.98,
  total_agb_tons: 7180.54,
  total_sequestered_co2e_tons: 12374.47,
  mean_ndvi: 0.6864,
  mean_ndre: 0.5079,
  zero_net_loss_verified: true,
  encroachment_alert_count: 0,
  zones: [
    {
      zone_id: "ILO-HIN-01",
      barangay: "Brgy. Hinactacan (Eco-Park Core)",
      center: { lat: 10.7285, lon: 122.5835 },
      area_ha: 18.4,
      mean_ndvi: 0.732,
      mean_ndre: 0.5417,
      agb_t_per_ha: 174.24,
      sequestered_co2e_tons: 5525.03,
      net_canopy_change_pct: 1.67,
      encroachment_alert: false,
      alert_reason: null,
    },
    {
      zone_id: "ILO-HIN-02",
      barangay: "Brgy. Hinactacan (Jaro Floodway Mouth)",
      center: { lat: 10.7322, lon: 122.588 },
      area_ha: 14.18,
      mean_ndvi: 0.6688,
      mean_ndre: 0.4949,
      agb_t_per_ha: 162.51,
      sequestered_co2e_tons: 3971.24,
      net_canopy_change_pct: -1.65,
      encroachment_alert: false,
      alert_reason: null,
    },
    {
      zone_id: "ILO-BIT-03",
      barangay: "Brgy. Bito-on (Iloilo-Guimaras Buffer)",
      center: { lat: 10.7238, lon: 122.5792 },
      area_ha: 10.4,
      mean_ndvi: 0.6584,
      mean_ndre: 0.4872,
      agb_t_per_ha: 160.59,
      sequestered_co2e_tons: 2878.2,
      net_canopy_change_pct: 1.29,
      encroachment_alert: false,
      alert_reason: null,
    },
  ],
};

const API_BASE =
  process.env.NEXT_PUBLIC_SATELLITE_API_URL || "http://127.0.0.1:8000";

export async function fetchTelemetry(): Promise<{
  report: TelemetryReport;
  liveApiReachable: boolean;
}> {
  try {
    const res = await fetch(`${API_BASE}/api/v1/telemetry`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const report: TelemetryReport = await res.json();
    return { report, liveApiReachable: true };
  } catch {
    return { report: FALLBACK_TELEMETRY, liveApiReachable: false };
  }
}

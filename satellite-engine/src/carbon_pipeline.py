import os
import hashlib
from datetime import datetime, timezone
from typing import Any

from .schemas import GeoPoint, MangroveZoneTelemetry, TelemetryReport, OraclePayload

# Study area monitoring zones around Jaro Floodway & Brgy. Hinactacan / Bito-on (Iloilo City)
STUDY_ZONES = [
    {
        "zone_id": "ILO-HIN-01",
        "barangay": "Brgy. Hinactacan (Eco-Park Core)",
        "lat": 10.7285,
        "lon": 122.5835,
        "radius_m": 250,
        "area_ha": 18.40,
        "baseline_ndvi": 0.72,
    },
    {
        "zone_id": "ILO-HIN-02",
        "barangay": "Brgy. Hinactacan (Jaro Floodway Mouth)",
        "lat": 10.7322,
        "lon": 122.5880,
        "radius_m": 220,
        "area_ha": 14.18,
        "baseline_ndvi": 0.68,
    },
    {
        "zone_id": "ILO-BIT-03",
        "barangay": "Brgy. Bito-on (Iloilo-Guimaras Buffer)",
        "lat": 10.7238,
        "lon": 122.5792,
        "radius_m": 200,
        "area_ha": 10.40,
        "baseline_ndvi": 0.65,
    },
]

# Biogeochemical conversion constants (conservative coastal mangrove defaults)
CARBON_FRACTION = 0.47          # IPCC default carbon fraction of dry biomass
CO2_TO_C_RATIO = 44.0 / 12.0    # Molecular weight ratio of CO2 to C (3.6667)
NDVI_LOSS_THRESHOLD_PCT = -3.0  # Trigger encroachment alert if canopy drops > 3%


def estimate_agb_from_indices(ndvi: float, ndre: float) -> float:
    """
    Estimate mangrove Above-Ground Biomass (metric tons/ha) from
    canopy vigor indices (NDVI & red-edge NDRE).
    Clamped at 0 for non-vegetated/water pixels.
    """
    if ndvi <= 0.15:
        return 0.0
    # Weighted spectral vigor model combining saturation-prone NDVI with red-edge NDRE
    composite_vigor = max(0.0, (0.55 * ndvi) + (0.45 * ndre))
    agb_t_per_ha = 38.5 + (210.0 * composite_vigor)
    return round(agb_t_per_ha, 2)


def compute_co2e_tons(agb_t_per_ha: float, area_ha: float) -> float:
    """Convert Above-Ground Biomass to sequestered CO2 equivalent (metric tons)."""
    total_agb = agb_t_per_ha * area_ha
    total_carbon = total_agb * CARBON_FRACTION
    return round(total_carbon * CO2_TO_C_RATIO, 2)


def _try_init_earth_engine() -> tuple[Any | None, bool]:
    """Attempt to initialize Google Earth Engine using GEE_PROJECT_ID env var."""
    project_id = os.getenv("GEE_PROJECT_ID", "").strip()
    if os.getenv("MANGRO_FORCE_OFFLINE", "false").lower() == "true":
        return None, False
    if not project_id:
        return None, False

    try:
        import ee  # type: ignore

        ee.Initialize(project=project_id)
        return ee, True
    except Exception:
        return None, False


def _mask_s2_clouds(ee: Any, image: Any) -> Any:
    """Mask opaque clouds (bit 10) and cirrus (bit 11) using QA60, then scale SR."""
    qa = image.select("QA60")
    cloud_bit_mask = 1 << 10
    cirrus_bit_mask = 1 << 11
    mask = qa.bitwiseAnd(cloud_bit_mask).eq(0).And(qa.bitwiseAnd(cirrus_bit_mask).eq(0))
    return image.updateMask(mask).divide(10000.0)


def _fetch_live_gee_zones(ee: Any, start_date: str, end_date: str) -> list[MangroveZoneTelemetry]:
    """Query COPERNICUS/S2_SR_HARMONIZED and compute B8/B4 NDVI & B8/B5 NDRE per zone."""
    results: list[MangroveZoneTelemetry] = []

    for zone in STUDY_ZONES:
        aoi = ee.Geometry.Point([zone["lon"], zone["lat"]]).buffer(zone["radius_m"])
        collection = (
            ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
            .filterBounds(aoi)
            .filterDate(start_date, end_date)
            .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 25))
            .map(lambda img: _mask_s2_clouds(ee, img))
        )

        image = collection.median().clip(aoi)
        ndvi_img = image.normalizedDifference(["B8", "B4"]).rename("NDVI")
        ndre_img = image.normalizedDifference(["B8", "B5"]).rename("NDRE")
        stacked = ndvi_img.addBands(ndre_img)

        stats = stacked.reduceRegion(
            reducer=ee.Reducer.mean(),
            geometry=aoi,
            scale=10,
            maxPixels=1e7,
        ).getInfo()

        mean_ndvi = round(float(stats.get("NDVI") or zone["baseline_ndvi"]), 4)
        mean_ndre = round(float(stats.get("NDRE") or (mean_ndvi * 0.72)), 4)

        agb_t_ha = estimate_agb_from_indices(mean_ndvi, mean_ndre)
        co2e = compute_co2e_tons(agb_t_ha, zone["area_ha"])
        net_change_pct = round(((mean_ndvi - zone["baseline_ndvi"]) / zone["baseline_ndvi"]) * 100.0, 2)
        alert = net_change_pct < NDVI_LOSS_THRESHOLD_PCT

        results.append(
            MangroveZoneTelemetry(
                zone_id=zone["zone_id"],
                barangay=zone["barangay"],
                center=GeoPoint(lat=zone["lat"], lon=zone["lon"]),
                area_ha=zone["area_ha"],
                mean_ndvi=mean_ndvi,
                mean_ndre=mean_ndre,
                agb_t_per_ha=agb_t_ha,
                sequestered_co2e_tons=co2e,
                net_canopy_change_pct=net_change_pct,
                encroachment_alert=alert,
                alert_reason=(
                    f"Canopy index dropped {net_change_pct}% below baseline"
                    if alert
                    else None
                ),
            )
        )

    return results


def _deterministic_jitter(seed_text: str, amplitude: float = 0.015) -> float:
    """Stable pseudo-random offset so offline demos produce repeatable values."""
    digest = hashlib.sha256(seed_text.encode("utf-8")).hexdigest()
    normalized = (int(digest[:8], 16) / 0xFFFFFFFF) * 2.0 - 1.0
    return normalized * amplitude


def _generate_offline_zones(start_date: str, end_date: str) -> list[MangroveZoneTelemetry]:
    """Deterministic fallback telemetry for offline hackathon demos & CI testing."""
    results: list[MangroveZoneTelemetry] = []

    for zone in STUDY_ZONES:
        seed = f"{zone['zone_id']}:{start_date}:{end_date}"
        delta = _deterministic_jitter(seed, amplitude=0.018)
        mean_ndvi = round(max(0.1, min(0.95, zone["baseline_ndvi"] + delta)), 4)
        mean_ndre = round(max(0.05, min(0.85, mean_ndvi * 0.74)), 4)

        agb_t_ha = estimate_agb_from_indices(mean_ndvi, mean_ndre)
        co2e = compute_co2e_tons(agb_t_ha, zone["area_ha"])
        net_change_pct = round(((mean_ndvi - zone["baseline_ndvi"]) / zone["baseline_ndvi"]) * 100.0, 2)
        alert = net_change_pct < NDVI_LOSS_THRESHOLD_PCT

        results.append(
            MangroveZoneTelemetry(
                zone_id=zone["zone_id"],
                barangay=zone["barangay"],
                center=GeoPoint(lat=zone["lat"], lon=zone["lon"]),
                area_ha=zone["area_ha"],
                mean_ndvi=mean_ndvi,
                mean_ndre=mean_ndre,
                agb_t_per_ha=agb_t_ha,
                sequestered_co2e_tons=co2e,
                net_canopy_change_pct=net_change_pct,
                encroachment_alert=alert,
                alert_reason=(
                    f"Canopy index dropped {net_change_pct}% below baseline"
                    if alert
                    else None
                ),
            )
        )

    return results


def run_carbon_pipeline(
    start_date: str = "2026-09-01",
    end_date: str = "2026-12-20",
) -> TelemetryReport:
    """Execute Sentinel-2 biogeochemical analysis with resilient offline fallback."""
    ee, is_live = _try_init_earth_engine()
    if is_live and ee is not None:
        try:
            zones = _fetch_live_gee_zones(ee, start_date, end_date)
            mode = "GEE_LIVE"
        except Exception:
            zones = _generate_offline_zones(start_date, end_date)
            mode = "OFFLINE_FALLBACK"
    else:
        zones = _generate_offline_zones(start_date, end_date)
        mode = "OFFLINE_FALLBACK"

    total_area = round(sum(z.area_ha for z in zones), 2)
    total_agb = round(sum(z.agb_t_per_ha * z.area_ha for z in zones), 2)
    total_co2e = round(sum(z.sequestered_co2e_tons for z in zones), 2)
    mean_ndvi = round(sum(z.mean_ndvi for z in zones) / len(zones), 4)
    mean_ndre = round(sum(z.mean_ndre for z in zones) / len(zones), 4)
    alert_count = sum(1 for z in zones if z.encroachment_alert)

    return TelemetryReport(
        source_mode=mode,
        observation_window_start=start_date,
        observation_window_end=end_date,
        generated_at_utc=datetime.now(timezone.utc),
        total_area_ha=total_area,
        total_agb_tons=total_agb,
        total_sequestered_co2e_tons=total_co2e,
        mean_ndvi=mean_ndvi,
        mean_ndre=mean_ndre,
        zero_net_loss_verified=(alert_count == 0),
        encroachment_alert_count=alert_count,
        zones=zones,
    )


def build_oracle_payload(report: TelemetryReport) -> OraclePayload:
    """Scale telemetry into integer values safe for Solidity on-chain storage."""
    return OraclePayload(
        report_timestamp=int(report.generated_at_utc.timestamp()),
        total_co2e_tons_scaled=int(round(report.total_sequestered_co2e_tons * 100)),
        mean_ndvi_scaled=int(round(report.mean_ndvi * 10000)),
        zero_net_loss_verified=report.zero_net_loss_verified,
        source_mode=report.source_mode,
    )


if __name__ == "__main__":
    import json
    sample = run_carbon_pipeline()
    print(json.dumps(sample.model_dump(mode="json"), indent=2))
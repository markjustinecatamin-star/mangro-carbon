from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class GeoPoint(BaseModel):
    lat: float = Field(..., description="WGS84 latitude")
    lon: float = Field(..., description="WGS84 longitude")


class MangroveZoneTelemetry(BaseModel):
    zone_id: str
    barangay: str
    center: GeoPoint
    area_ha: float
    mean_ndvi: float = Field(..., ge=-1.0, le=1.0)
    mean_ndre: float = Field(..., ge=-1.0, le=1.0)
    agb_t_per_ha: float = Field(..., description="Above-ground biomass (metric tons/ha)")
    sequestered_co2e_tons: float = Field(..., description="Total sequestered CO2e (metric tons)")
    net_canopy_change_pct: float
    encroachment_alert: bool
    alert_reason: Optional[str] = None


class TelemetryReport(BaseModel):
    project: str = "Project MANGRO-CARBON"
    study_area: str = "Jaro Floodway & Brgy. Hinactacan / Brgy. Bito-on Delta, Iloilo City"
    source_mode: Literal["GEE_LIVE", "OFFLINE_FALLBACK"]
    dataset_id: str = "COPERNICUS/S2_SR_HARMONIZED"
    observation_window_start: str
    observation_window_end: str
    generated_at_utc: datetime
    total_area_ha: float
    total_agb_tons: float
    total_sequestered_co2e_tons: float
    mean_ndvi: float
    mean_ndre: float
    zero_net_loss_verified: bool
    encroachment_alert_count: int
    zones: list[MangroveZoneTelemetry]


class OraclePayload(BaseModel):
    """Compact payload formatted for BlueCarbonVault.sol attestation."""
    report_timestamp: int
    total_co2e_tons_scaled: int = Field(..., description="CO2e * 100 (2 decimal precision)")
    mean_ndvi_scaled: int = Field(..., description="NDVI * 10000")
    zero_net_loss_verified: bool
    source_mode: Literal["GEE_LIVE", "OFFLINE_FALLBACK"]
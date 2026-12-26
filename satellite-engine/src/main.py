from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from .carbon_pipeline import build_oracle_payload, run_carbon_pipeline
from .schemas import MangroveZoneTelemetry, OraclePayload, TelemetryReport

app = FastAPI(
    title="Project MANGRO-CARBON Satellite Engine",
    description=(
        "Sentinel-2 multispectral NDVI/NDRE and blue carbon sequestration API "
        "for the Jaro Floodway & Brgy. Hinactacan / Bito-on Mangrove Delta, Iloilo City."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "mangro-carbon-satellite-engine"}


@app.get("/api/v1/telemetry", response_model=TelemetryReport)
def get_telemetry(
    start_date: str = Query("2026-09-01", description="ISO start date (YYYY-MM-DD)"),
    end_date: str = Query("2026-12-20", description="ISO end date (YYYY-MM-DD)"),
) -> TelemetryReport:
    return run_carbon_pipeline(start_date=start_date, end_date=end_date)


@app.get("/api/v1/telemetry/zones", response_model=list[MangroveZoneTelemetry])
def get_zones(
    start_date: str = Query("2026-09-01"),
    end_date: str = Query("2026-12-20"),
) -> list[MangroveZoneTelemetry]:
    return run_carbon_pipeline(start_date=start_date, end_date=end_date).zones


@app.get("/api/v1/oracle-payload", response_model=OraclePayload)
def get_oracle_payload(
    start_date: str = Query("2026-09-01"),
    end_date: str = Query("2026-12-20"),
) -> OraclePayload:
    report = run_carbon_pipeline(start_date=start_date, end_date=end_date)
    return build_oracle_payload(report)
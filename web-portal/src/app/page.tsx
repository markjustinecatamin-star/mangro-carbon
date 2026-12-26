"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Satellite, Trees, ShieldCheck, AlertTriangle, RefreshCw } from "lucide-react";
import {
  FALLBACK_TELEMETRY,
  fetchTelemetry,
  type TelemetryReport,
} from "@/lib/telemetry";
import SponsorEscrowCard from "@/components/SponsorEscrowCard";

const MangroveMap = dynamic(() => import("@/components/MangroveMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[440px] w-full rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center text-slate-400 text-sm">
      Loading Sentinel-2 GIS layer...
    </div>
  ),
});

export default function HomePage() {
  const [report, setReport] = useState<TelemetryReport>(FALLBACK_TELEMETRY);
  const [liveApi, setLiveApi] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { report: fresh, liveApiReachable } = await fetchTelemetry();
    setReport(fresh);
    setLiveApi(liveApiReachable);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-6 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold tracking-wider uppercase">
              <Satellite className="w-4 h-4" />
              Project MANGRO-CARBON â€¢ WVSU ICT
            </div>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">
              Coastal Blue Carbon Command Dashboard
            </h1>
            <p className="text-sm text-slate-400 mt-1">{report.study_area}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`text-xs px-3 py-1.5 rounded-full border font-medium ${
                liveApi
                  ? "bg-emerald-950/60 border-emerald-700 text-emerald-300"
                  : "bg-amber-950/60 border-amber-700 text-amber-300"
              }`}
            >
              {liveApi ? "API Connected" : "Offline Snapshot"} â€¢{" "}
              {report.source_mode}
            </span>
            <button
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Trees className="w-3.5 h-3.5 text-emerald-400" />
              Monitored Canopy
            </div>
            <div className="text-2xl font-bold mt-1">
              {report.total_area_ha.toFixed(2)}{" "}
              <span className="text-sm font-normal text-slate-400">ha</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400">Sequestered COâ‚‚e</div>
            <div className="text-2xl font-bold mt-1 text-emerald-400">
              {report.total_sequestered_co2e_tons.toLocaleString()}{" "}
              <span className="text-sm font-normal text-slate-400">t</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400">Mean NDVI / NDRE</div>
            <div className="text-2xl font-bold mt-1 font-mono">
              {report.mean_ndvi.toFixed(4)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              NDRE: {report.mean_ndre.toFixed(4)} â€¢ AGB:{" "}
              {report.total_agb_tons.toLocaleString()} t
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="text-xs text-slate-400">Verification Status</div>
            <div
              className={`text-lg font-bold mt-1 flex items-center gap-1.5 ${
                report.zero_net_loss_verified ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {report.zero_net_loss_verified ? (
                <>
                  <ShieldCheck className="w-5 h-5" /> Zero Net Loss
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5" />{" "}
                  {report.encroachment_alert_count} Alert(s)
                </>
              )}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Window: {report.observation_window_start} â†’{" "}
              {report.observation_window_end}
            </div>
          </div>
        </section>

        {/* Map + Sponsor Escrow */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>
                Sentinel-2 Spatial View â€” Jaro Floodway / Brgy. Hinactacan
                (10.7285Â° N, 122.5835Â° E)
              </span>
              <span className="font-mono">{report.dataset_id}</span>
            </div>
            <MangroveMap zones={report.zones} />
          </div>

          <SponsorEscrowCard
            totalCo2eTons={report.total_sequestered_co2e_tons}
            meanNdvi={report.mean_ndvi}
            zeroNetLossVerified={report.zero_net_loss_verified}
          />
        </section>

        {/* Zone Table */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Monitored Mangrove Zones</h2>
            <span className="text-xs text-slate-400">
              {report.zones.length} Active Sectors
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3">Zone</th>
                  <th className="px-5 py-3">Barangay Sector</th>
                  <th className="px-5 py-3 text-right">Area (ha)</th>
                  <th className="px-5 py-3 text-right">NDVI</th>
                  <th className="px-5 py-3 text-right">AGB (t/ha)</th>
                  <th className="px-5 py-3 text-right">COâ‚‚e (t)</th>
                  <th className="px-5 py-3 text-right">Change</th>
                  <th className="px-5 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {report.zones.map((z) => (
                  <tr key={z.zone_id} className="hover:bg-slate-800/40 transition">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-200">
                      {z.zone_id}
                    </td>
                    <td className="px-5 py-3 text-slate-300">{z.barangay}</td>
                    <td className="px-5 py-3 text-right font-mono">
                      {z.area_ha.toFixed(2)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-emerald-400">
                      {z.mean_ndvi.toFixed(4)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono">
                      {z.agb_t_per_ha.toFixed(2)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold">
                      {z.sequestered_co2e_tons.toLocaleString()}
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono ${
                        z.net_canopy_change_pct >= 0
                          ? "text-emerald-400"
                          : "text-amber-400"
                      }`}
                    >
                      {z.net_canopy_change_pct > 0 ? "+" : ""}
                      {z.net_canopy_change_pct}%
                    </td>
                    <td className="px-5 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          z.encroachment_alert
                            ? "bg-red-950 text-red-300 border border-red-800"
                            : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        }`}
                      >
                        {z.encroachment_alert ? "Alert" : "Healthy"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

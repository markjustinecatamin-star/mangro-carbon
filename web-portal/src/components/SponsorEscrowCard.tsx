"use client";

import { useState } from "react";
import { ShieldCheck, CheckCircle2, Coins } from "lucide-react";

interface SponsorEscrowCardProps {
  totalCo2eTons: number;
  meanNdvi: number;
  zeroNetLossVerified: boolean;
}

export default function SponsorEscrowCard({
  totalCo2eTons,
  meanNdvi,
  zeroNetLossVerified,
}: SponsorEscrowCardProps) {
  const [credits, setCredits] = useState(10);
  const [txHash, setTxHash] = useState<string | null>(null);
  const pricePerTonPol = 0.25;
  const totalPol = (credits * pricePerTonPol).toFixed(2);

  const handleSimulateSponsor = () => {
    const pseudoHash =
      "0x" +
      Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join("");
    setTxHash(pseudoHash);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
            <Coins className="w-4 h-4" />
            Web2.5 Escrow Sponsor Portal
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            Polygon Amoy
          </span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed mb-4">
          Sponsor verified blue carbon conservation credits directly into{" "}
          <span className="font-mono text-slate-200">BlueCarbonVault.sol</span>.
          Quarterly fisherfolk dividends unlock only when Sentinel-2 telemetry
          confirms zero net canopy loss.
        </p>

        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1.5 mb-4">
          <div className="flex justify-between">
            <span className="text-slate-400">Oracle COâ‚‚e (scaled Ã—100)</span>
            <span className="font-mono text-slate-100">
              {Math.round(totalCo2eTons * 100).toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Oracle NDVI (scaled Ã—10000)</span>
            <span className="font-mono text-slate-100">
              {Math.round(meanNdvi * 10000)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Zero-Net-Loss Gate</span>
            <span
              className={`font-semibold flex items-center gap-1 ${
                zeroNetLossVerified ? "text-emerald-400" : "text-red-400"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {zeroNetLossVerified ? "UNLOCKED" : "PAUSED"}
            </span>
          </div>
        </div>

        <label className="block text-xs text-slate-400 mb-1">
          Conservation Credits (Metric Tons COâ‚‚e)
        </label>
        <input
          type="range"
          min={1}
          max={100}
          value={credits}
          onChange={(e) => setCredits(Number(e.target.value))}
          className="w-full accent-emerald-500"
        />
        <div className="flex justify-between text-xs mt-1 text-slate-300">
          <span>{credits} t COâ‚‚e</span>
          <span className="font-mono font-semibold text-emerald-400">
            {totalPol} POL
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <button
          onClick={handleSimulateSponsor}
          className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 transition text-white text-sm font-semibold py-2.5 px-4 cursor-pointer"
        >
          Deposit to Conservation Vault
        </button>

        {txHash && (
          <div className="rounded-lg bg-emerald-950/50 border border-emerald-800/60 p-2.5 text-[11px] text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="break-all">
              <div className="font-semibold">Demo escrow pledge recorded</div>
              <div className="font-mono text-emerald-400/90 mt-0.5">
                {txHash.slice(0, 22)}...{txHash.slice(-10)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

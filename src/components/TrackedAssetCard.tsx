"use client";

import { TrackedAsset, Signal } from "@/types";

interface TrackedAssetCardProps {
  asset: TrackedAsset;
  onAnalyze: (id: string) => void;
  onRemove: (id: string) => void;
  isLoading?: boolean;
}

const SIGNAL_COLORS: Record<Signal, string> = {
  acheter: "text-emerald-400",
  vendre: "text-red-400",
  attendre: "text-amber-400",
};

const SIGNAL_BG: Record<Signal, string> = {
  acheter: "border-emerald-800 bg-emerald-950/40",
  vendre: "border-red-800 bg-red-950/40",
  attendre: "border-amber-800 bg-amber-950/40",
};

function formatPrice(price: number): string {
  if (price >= 1000)
    return price.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

export default function TrackedAssetCard({
  asset,
  onAnalyze,
  onRemove,
  isLoading = false,
}: TrackedAssetCardProps) {
  const { objective, lastAnalysis, lastPriceData } = asset;
  const signal = lastAnalysis?.signal;

  return (
    <div
      className={`border p-4 ${
        signal
          ? SIGNAL_BG[signal]
          : "border-neutral-800 bg-neutral-950"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-white">
              {objective.assetSymbol}
            </span>
            <span className="text-xs text-neutral-500 border border-neutral-800 px-1.5 py-0.5">
              {objective.marketType}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {objective.assetName !== objective.assetSymbol
              ? objective.assetName
              : ""}
          </p>
        </div>

        {signal && (
          <span
            className={`text-xs font-bold uppercase tracking-wider ${SIGNAL_COLORS[signal]}`}
          >
            {signal}
          </span>
        )}
      </div>

      {lastPriceData && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <div>
            <p className="text-xs text-neutral-600">Prix</p>
            <p className="text-sm font-medium text-white">
              {formatPrice(lastPriceData.currentPrice)} {lastPriceData.currency}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-600">Variation 24h</p>
            <p
              className={`text-sm font-medium ${
                lastPriceData.priceChangePercent24h >= 0
                  ? "text-emerald-400"
                  : "text-red-400"
              }`}
            >
              {lastPriceData.priceChangePercent24h >= 0 ? "+" : ""}
              {lastPriceData.priceChangePercent24h.toFixed(2)}%
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 mb-3 text-xs text-neutral-600">
        {objective.targetPrice && (
          <div>
            <p>Cible</p>
            <p className="text-neutral-400">
              {formatPrice(objective.targetPrice)}
            </p>
          </div>
        )}
        {objective.stopLoss && (
          <div>
            <p>Stop</p>
            <p className="text-neutral-400">
              {formatPrice(objective.stopLoss)}
            </p>
          </div>
        )}
        <div>
          <p>Horizon</p>
          <p className="text-neutral-400">{objective.timeHorizon}</p>
        </div>
      </div>

      {lastAnalysis && (
        <div className="mb-3 border-t border-neutral-800/50 pt-3">
          <p className="text-xs text-neutral-400 leading-relaxed line-clamp-2">
            {lastAnalysis.summary}
          </p>
          {lastAnalysis.confidenceScore && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 h-1 bg-neutral-800">
                <div
                  className={`h-full ${
                    lastAnalysis.confidenceScore >= 70
                      ? "bg-emerald-600"
                      : lastAnalysis.confidenceScore >= 40
                        ? "bg-amber-600"
                        : "bg-red-600"
                  }`}
                  style={{ width: `${lastAnalysis.confidenceScore}%` }}
                />
              </div>
              <span className="text-xs text-neutral-600">
                {lastAnalysis.confidenceScore}%
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => onAnalyze(asset.id)}
          disabled={isLoading}
          className="flex-1 py-1.5 text-xs font-medium bg-white text-black hover:bg-neutral-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLoading ? "Analyse..." : "Analyser"}
        </button>
        <button
          onClick={() => onRemove(asset.id)}
          className="py-1.5 px-3 text-xs text-neutral-600 hover:text-red-400 border border-neutral-800 hover:border-red-900 transition-colors"
        >
          Retirer
        </button>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { PriceData } from "@/types";

function formatPrice(price: number): string {
  if (price >= 1000)
    return price.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

function formatVolume(volume: number): string {
  if (volume >= 1_000_000_000)
    return `${(volume / 1_000_000_000).toFixed(2)}B`;
  if (volume >= 1_000_000) return `${(volume / 1_000_000).toFixed(2)}M`;
  if (volume >= 1_000) return `${(volume / 1_000).toFixed(2)}K`;
  return volume.toFixed(0);
}

function PriceRow({ coin }: { coin: PriceData }) {
  const positive = coin.priceChangePercent24h >= 0;

  return (
    <div className="flex items-center justify-between py-2.5 border-b border-neutral-900 last:border-0 hover:bg-neutral-900/50 px-2 -mx-2 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 bg-neutral-800 flex items-center justify-center flex-shrink-0">
          <span className="text-xs font-bold text-neutral-300">
            {coin.symbol.slice(0, 2)}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{coin.name}</p>
          <p className="text-xs text-neutral-500">{coin.symbol}</p>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-shrink-0">
        <div className="text-right hidden sm:block">
          <p className="text-xs text-neutral-500">Volume</p>
          <p className="text-xs text-neutral-400">
            {formatVolume(coin.volume24h)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-white">
            {formatPrice(coin.currentPrice)}
          </p>
          <p
            className={`text-xs font-medium ${positive ? "text-emerald-400" : "text-red-400"}`}
          >
            {positive ? "+" : ""}
            {coin.priceChangePercent24h.toFixed(2)}%
          </p>
        </div>
      </div>
    </div>
  );
}

export default function MarketOverview() {
  const [coins, setCoins] = useState<PriceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/overview");
      if (!res.ok) throw new Error("Erreur de chargement");
      const data = await res.json();
      setCoins(data.cryptos || []);
      setLastUpdate(new Date());
      setError(null);
    } catch {
      setError("Impossible de charger les données de marché");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
          Marche crypto — Top 10
        </h3>
        <div className="flex items-center gap-2">
          {lastUpdate && (
            <span className="text-xs text-neutral-700">
              {lastUpdate.toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <button
            onClick={fetchData}
            disabled={loading}
            className="text-xs text-neutral-600 hover:text-neutral-400 transition-colors disabled:opacity-40"
          >
            Actualiser
          </button>
        </div>
      </div>

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-12 bg-neutral-900 animate-pulse"
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="border border-neutral-800 p-3">
          <p className="text-sm text-neutral-500">{error}</p>
          <button
            onClick={fetchData}
            className="text-xs text-neutral-400 hover:text-white transition-colors mt-2 underline"
          >
            Reessayer
          </button>
        </div>
      )}

      {!loading && !error && coins.length > 0 && (
        <div>
          {coins.map((coin) => (
            <PriceRow key={coin.symbol} coin={coin} />
          ))}
        </div>
      )}

      {!loading && !error && coins.length === 0 && (
        <p className="text-sm text-neutral-600">Aucune donnee disponible</p>
      )}
    </div>
  );
}

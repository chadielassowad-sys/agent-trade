import { MarketSignals } from "@/types";

export async function fetchFearGreedIndex(): Promise<{
  value: number;
  label: string;
} | null> {
  try {
    const res = await fetch("https://api.alternative.me/fng/?limit=1", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.data?.[0];
    if (!item) return null;
    return {
      value: parseInt(item.value, 10),
      label: item.value_classification,
    };
  } catch {
    return null;
  }
}

export async function fetchTrendingCryptos(): Promise<string[]> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/search/trending",
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const coins = data?.coins || [];
    return coins
      .slice(0, 7)
      .map(
        (c: { item: { symbol: string; name: string } }) =>
          `${c.item.symbol} (${c.item.name})`
      );
  } catch {
    return [];
  }
}

export async function fetchGlobalCryptoMarket(): Promise<{
  totalMarketCap: number;
  totalVolume: number;
  btcDominance: number;
  marketCapChange24h: number;
} | null> {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/global", {
      next: { revalidate: 1800 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const d = data?.data;
    if (!d) return null;
    return {
      totalMarketCap: d.total_market_cap?.usd || 0,
      totalVolume: d.total_volume?.usd || 0,
      btcDominance: d.market_cap_percentage?.btc || 0,
      marketCapChange24h: d.market_cap_change_percentage_24h_usd || 0,
    };
  } catch {
    return null;
  }
}

export async function fetchAllMarketSignals(): Promise<MarketSignals & {
  globalMarketCap?: number;
  btcDominance?: number;
  marketCapChange24h?: number;
}> {
  const [fng, trending, global] = await Promise.allSettled([
    fetchFearGreedIndex(),
    fetchTrendingCryptos(),
    fetchGlobalCryptoMarket(),
  ]);

  const fngData = fng.status === "fulfilled" ? fng.value : null;
  const trendingData = trending.status === "fulfilled" ? trending.value : [];
  const globalData = global.status === "fulfilled" ? global.value : null;

  return {
    fearGreedIndex: fngData?.value ?? null,
    fearGreedLabel: fngData?.label ?? null,
    trendingAssets: trendingData,
    globalMarketCap: globalData?.totalMarketCap,
    btcDominance: globalData?.btcDominance,
    marketCapChange24h: globalData?.marketCapChange24h,
  };
}

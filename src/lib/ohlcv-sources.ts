/**
 * Sources OHLCV gratuites, sans clé API:
 * - Binance API       : crypto (bougies journalieres, 1200 req/min)
 * - Yahoo Finance     : actions et ETF (non officiel mais stable)
 * - Frankfurter (ECB) : forex (taux officiels Banque Centrale Europeenne)
 */

import { Candle } from "./technical-indicators";
import { MarketType } from "@/types";

// Map des symboles vers les paires Binance (SYMBOL + USDT)
const BINANCE_SYMBOL_MAP: Record<string, string> = {
  BTC: "BTCUSDT",
  ETH: "ETHUSDT",
  BNB: "BNBUSDT",
  SOL: "SOLUSDT",
  ADA: "ADAUSDT",
  XRP: "XRPUSDT",
  DOT: "DOTUSDT",
  DOGE: "DOGEUSDT",
  AVAX: "AVAXUSDT",
  MATIC: "MATICUSDT",
  LINK: "LINKUSDT",
  UNI: "UNIUSDT",
  LTC: "LTCUSDT",
  ATOM: "ATOMUSDT",
  TRX: "TRXUSDT",
  TON: "TONUSDT",
  SHIB: "SHIBUSDT",
  APT: "APTUSDT",
  ARB: "ARBUSDT",
  OP: "OPUSDT",
  SUI: "SUIUSDT",
  INJ: "INJUSDT",
};

export async function fetchBinanceCandles(
  symbol: string,
  interval = "1d",
  limit = 100
): Promise<Candle[]> {
  const binancePair =
    BINANCE_SYMBOL_MAP[symbol.toUpperCase()] ||
    `${symbol.toUpperCase()}USDT`;

  const url = `https://api.binance.com/api/v3/klines?symbol=${binancePair}&interval=${interval}&limit=${limit}`;

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) {
      // Fallback: essayer sans USDT (ex: BTCBUSD)
      const url2 = `https://api.binance.com/api/v3/klines?symbol=${symbol.toUpperCase()}BUSD&interval=${interval}&limit=${limit}`;
      const res2 = await fetch(url2, { next: { revalidate: 3600 } });
      if (!res2.ok) return [];
      const data2 = await res2.json();
      return parseBinanceKlines(data2);
    }
    const data = await res.json();
    return parseBinanceKlines(data);
  } catch {
    return [];
  }
}

function parseBinanceKlines(
  data: [number, string, string, string, string, string, ...unknown[]][]
): Candle[] {
  if (!Array.isArray(data)) return [];
  return data.map((k) => ({
    timestamp: k[0],
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
  }));
}

export async function fetchBinanceTicker24h(symbol: string): Promise<{
  lastPrice: number;
  priceChange: number;
  priceChangePercent: number;
  high: number;
  low: number;
  volume: number;
} | null> {
  const binancePair =
    BINANCE_SYMBOL_MAP[symbol.toUpperCase()] ||
    `${symbol.toUpperCase()}USDT`;

  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${binancePair}`,
      { next: { revalidate: 30 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      lastPrice: parseFloat(data.lastPrice),
      priceChange: parseFloat(data.priceChange),
      priceChangePercent: parseFloat(data.priceChangePercent),
      high: parseFloat(data.highPrice),
      low: parseFloat(data.lowPrice),
      volume: parseFloat(data.quoteVolume),
    };
  } catch {
    return null;
  }
}

export async function fetchYahooFinanceCandles(
  symbol: string,
  range = "3mo"
): Promise<Candle[]> {
  const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=${range}`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; TradingAgent/1.0)",
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) return [];

    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return [];

    const timestamps: number[] = result.timestamp || [];
    const quote = result.indicators?.quote?.[0];
    if (!quote) return [];

    const opens: number[] = quote.open || [];
    const highs: number[] = quote.high || [];
    const lows: number[] = quote.low || [];
    const closes: number[] = quote.close || [];
    const volumes: number[] = quote.volume || [];

    return timestamps
      .map((ts, i) => ({
        timestamp: ts * 1000,
        open: opens[i] || 0,
        high: highs[i] || 0,
        low: lows[i] || 0,
        close: closes[i] || 0,
        volume: volumes[i] || 0,
      }))
      .filter((c) => c.close > 0);
  } catch {
    return [];
  }
}

export async function fetchYahooFinanceQuote(symbol: string): Promise<{
  currentPrice: number;
  priceChange: number;
  priceChangePercent: number;
  high: number;
  low: number;
  volume: number;
  marketCap: number | null;
  name: string;
} | null> {
  const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TradingAgent/1.0)",
        Accept: "application/json",
      },
      next: { revalidate: 300 },
    });

    if (!res.ok) return null;

    const data = await res.json();
    const result = data?.chart?.result?.[0];
    if (!result) return null;

    const meta = result.meta;
    const quote = result.indicators?.quote?.[0];
    if (!meta || !quote) return null;

    const closes: number[] = (quote.close || []).filter(
      (c: number) => c !== null
    );
    if (closes.length < 2) return null;

    const currentPrice = meta.regularMarketPrice || closes[closes.length - 1];
    const previousClose = meta.previousClose || closes[closes.length - 2];
    const priceChange = currentPrice - previousClose;
    const priceChangePercent = (priceChange / previousClose) * 100;

    return {
      currentPrice,
      priceChange,
      priceChangePercent,
      high: meta.regularMarketDayHigh || Math.max(...closes.slice(-5)),
      low: meta.regularMarketDayLow || Math.min(...closes.slice(-5)),
      volume: meta.regularMarketVolume || 0,
      marketCap: meta.marketCap || null,
      name: meta.longName || meta.shortName || symbol,
    };
  } catch {
    return null;
  }
}

// Frankfurter API — taux de change officiels de la BCE (Banque Centrale Europeenne)
// https://www.frankfurter.app/ — gratuit, sans cle, mis a jour chaque jour ouvrable
export async function fetchFrankfurterRate(
  from: string,
  to = "USD"
): Promise<{ rate: number; date: string } | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.app/latest?from=${from}&to=${to}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.[to];
    if (!rate) return null;
    return { rate, date: data.date };
  } catch {
    return null;
  }
}

export async function fetchFrankfurterHistory(
  from: string,
  to = "USD",
  days = 90
): Promise<Candle[]> {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const start = startDate.toISOString().split("T")[0];
  const end = endDate.toISOString().split("T")[0];

  try {
    const res = await fetch(
      `https://api.frankfurter.app/${start}..${end}?from=${from}&to=${to}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const rates = data?.rates;
    if (!rates) return [];

    const dates = Object.keys(rates).sort();
    return dates.map((date, i) => {
      const rate = rates[date][to] || 0;
      const prevRate = i > 0 ? (rates[dates[i - 1]][to] || rate) : rate;
      return {
        timestamp: new Date(date).getTime(),
        open: prevRate,
        high: Math.max(rate, prevRate),
        low: Math.min(rate, prevRate),
        close: rate,
        volume: 0,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchOHLCVCandles(
  symbol: string,
  marketType: MarketType
): Promise<Candle[]> {
  switch (marketType) {
    case "crypto": {
      const candles = await fetchBinanceCandles(symbol, "1d", 100);
      if (candles.length > 0) return candles;
      // Fallback vers l'historique CoinGecko si Binance echoue
      return [];
    }
    case "stocks": {
      return fetchYahooFinanceCandles(symbol, "3mo");
    }
    case "forex": {
      const [from, to] = symbol.includes("/")
        ? symbol.split("/")
        : [symbol, "USD"];
      return fetchFrankfurterHistory(from, to, 90);
    }
    default:
      return [];
  }
}

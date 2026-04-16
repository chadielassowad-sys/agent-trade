import { PriceData, MarketType } from "@/types";
import {
  fetchBinanceTicker24h,
  fetchYahooFinanceQuote,
  fetchFrankfurterRate,
} from "./ohlcv-sources";

const COINGECKO_BASE = "https://api.coingecko.com/api/v3";
const ALPHA_VANTAGE_BASE = "https://www.alphavantage.co/query";

const COINGECKO_ID_MAP: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  BNB: "binancecoin",
  SOL: "solana",
  ADA: "cardano",
  XRP: "ripple",
  DOT: "polkadot",
  DOGE: "dogecoin",
  AVAX: "avalanche-2",
  MATIC: "matic-network",
  LINK: "chainlink",
  UNI: "uniswap",
  LTC: "litecoin",
  ATOM: "cosmos",
  TRX: "tron",
  SHIB: "shiba-inu",
  APT: "aptos",
  ARB: "arbitrum",
  OP: "optimism",
  SUI: "sui",
  INJ: "injective-protocol",
  TON: "the-open-network",
};

export async function fetchCryptoPriceData(symbol: string): Promise<PriceData> {
  // Source primaire: Binance (temps reel, sans cle)
  const binanceTicker = await fetchBinanceTicker24h(symbol);

  if (binanceTicker) {
    // Complement: CoinGecko pour la capitalisation et le nom
    const coinId =
      COINGECKO_ID_MAP[symbol.toUpperCase()] || symbol.toLowerCase();
    let name = symbol.toUpperCase();
    let marketCap: number | null = null;

    try {
      const cgUrl = `${COINGECKO_BASE}/coins/markets?vs_currency=usd&ids=${coinId}&per_page=1&page=1&sparkline=false`;
      const cgRes = await fetch(cgUrl, { next: { revalidate: 300 } });
      if (cgRes.ok) {
        const cgData = await cgRes.json();
        if (cgData?.[0]) {
          name = cgData[0].name;
          marketCap = cgData[0].market_cap;
        }
      }
    } catch {
      // Pas bloquant
    }

    return {
      symbol: symbol.toUpperCase(),
      name,
      currentPrice: binanceTicker.lastPrice,
      priceChange24h: binanceTicker.priceChange,
      priceChangePercent24h: binanceTicker.priceChangePercent,
      volume24h: binanceTicker.volume,
      marketCap,
      high24h: binanceTicker.high,
      low24h: binanceTicker.low,
      currency: "USD",
      marketType: "crypto",
      timestamp: Date.now(),
    };
  }

  // Fallback: CoinGecko
  const coinId =
    COINGECKO_ID_MAP[symbol.toUpperCase()] || symbol.toLowerCase();
  const url = `${COINGECKO_BASE}/coins/markets?vs_currency=usd&ids=${coinId}&order=market_cap_desc&per_page=1&page=1&sparkline=false&price_change_percentage=24h`;
  const res = await fetch(url, { next: { revalidate: 60 } });

  if (!res.ok) {
    throw new Error(`Impossible de recuperer les donnees pour ${symbol}`);
  }

  const data = await res.json();
  if (!data || data.length === 0) {
    throw new Error(`Actif introuvable: ${symbol}. Verifiez le symbole (ex: BTC, ETH, SOL)`);
  }

  const coin = data[0];
  return {
    symbol: coin.symbol.toUpperCase(),
    name: coin.name,
    currentPrice: coin.current_price,
    priceChange24h: coin.price_change_24h,
    priceChangePercent24h: coin.price_change_percentage_24h,
    volume24h: coin.total_volume,
    marketCap: coin.market_cap,
    high24h: coin.high_24h,
    low24h: coin.low_24h,
    currency: "USD",
    marketType: "crypto",
    timestamp: Date.now(),
  };
}

export async function fetchStockPriceData(symbol: string): Promise<PriceData> {
  // Source primaire: Yahoo Finance (pas de limite de quota)
  const yahooQuote = await fetchYahooFinanceQuote(symbol);

  if (yahooQuote) {
    return {
      symbol: symbol.toUpperCase(),
      name: yahooQuote.name,
      currentPrice: yahooQuote.currentPrice,
      priceChange24h: yahooQuote.priceChange,
      priceChangePercent24h: yahooQuote.priceChangePercent,
      volume24h: yahooQuote.volume,
      marketCap: yahooQuote.marketCap,
      high24h: yahooQuote.high,
      low24h: yahooQuote.low,
      currency: "USD",
      marketType: "stocks",
      timestamp: Date.now(),
    };
  }

  // Fallback: Alpha Vantage (25 req/jour)
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
  if (!apiKey) {
    throw new Error(
      `Impossible de recuperer les donnees pour ${symbol}. Configurez ALPHA_VANTAGE_API_KEY comme backup.`
    );
  }

  const url = `${ALPHA_VANTAGE_BASE}?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`Erreur lors de la recuperation des donnees de ${symbol}`);
  }

  const data = await res.json();
  const quote = data["Global Quote"];

  if (!quote || !quote["05. price"]) {
    throw new Error(
      `Action introuvable: ${symbol}. Verifiez le ticker (ex: AAPL, TSLA, MSFT)`
    );
  }

  return {
    symbol: symbol.toUpperCase(),
    name: symbol.toUpperCase(),
    currentPrice: parseFloat(quote["05. price"]),
    priceChange24h: parseFloat(quote["09. change"]),
    priceChangePercent24h: parseFloat(
      quote["10. change percent"].replace("%", "")
    ),
    volume24h: parseFloat(quote["06. volume"]) || 0,
    marketCap: null,
    high24h: parseFloat(quote["03. high"]),
    low24h: parseFloat(quote["04. low"]),
    currency: "USD",
    marketType: "stocks",
    timestamp: Date.now(),
  };
}

export async function fetchForexPriceData(
  fromCurrency: string,
  toCurrency = "USD"
): Promise<PriceData> {
  // Source primaire: Frankfurter (BCE, sans cle, illimite)
  const frankfurter = await fetchFrankfurterRate(fromCurrency, toCurrency);

  if (frankfurter) {
    // Recuperer aussi le taux de la veille pour calculer la variation
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yDate = yesterday.toISOString().split("T")[0];

    let previousRate = frankfurter.rate;
    try {
      const prevRes = await fetch(
        `https://api.frankfurter.app/${yDate}?from=${fromCurrency}&to=${toCurrency}`,
        { next: { revalidate: 3600 } }
      );
      if (prevRes.ok) {
        const prevData = await prevRes.json();
        previousRate = prevData?.rates?.[toCurrency] || frankfurter.rate;
      }
    } catch {
      // Pas bloquant
    }

    const priceChange = frankfurter.rate - previousRate;
    const priceChangePercent =
      previousRate > 0 ? (priceChange / previousRate) * 100 : 0;

    return {
      symbol: `${fromCurrency}/${toCurrency}`,
      name: `${fromCurrency} / ${toCurrency}`,
      currentPrice: frankfurter.rate,
      priceChange24h: priceChange,
      priceChangePercent24h: priceChangePercent,
      volume24h: 0,
      marketCap: null,
      high24h: frankfurter.rate * 1.003,
      low24h: frankfurter.rate * 0.997,
      currency: toCurrency,
      marketType: "forex",
      timestamp: Date.now(),
    };
  }

  // Fallback: Alpha Vantage
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
  if (!apiKey) {
    throw new Error(
      `Impossible de recuperer le taux ${fromCurrency}/${toCurrency}. Configurez ALPHA_VANTAGE_API_KEY.`
    );
  }

  const url = `${ALPHA_VANTAGE_BASE}?function=CURRENCY_EXCHANGE_RATE&from_currency=${fromCurrency}&to_currency=${toCurrency}&apikey=${apiKey}`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`Erreur lors de la recuperation du taux de change`);
  }

  const data = await res.json();
  const rate = data["Realtime Currency Exchange Rate"];
  if (!rate) {
    throw new Error(
      `Paire de devises introuvable: ${fromCurrency}/${toCurrency}`
    );
  }

  const currentPrice = parseFloat(rate["5. Exchange Rate"]);
  return {
    symbol: `${fromCurrency}/${toCurrency}`,
    name: `${fromCurrency} / ${toCurrency}`,
    currentPrice,
    priceChange24h: 0,
    priceChangePercent24h: 0,
    volume24h: 0,
    marketCap: null,
    high24h: currentPrice * 1.005,
    low24h: currentPrice * 0.995,
    currency: toCurrency,
    marketType: "forex",
    timestamp: Date.now(),
  };
}

export async function fetchPriceData(
  symbol: string,
  marketType: MarketType
): Promise<PriceData> {
  switch (marketType) {
    case "crypto":
      return fetchCryptoPriceData(symbol);
    case "stocks":
      return fetchStockPriceData(symbol);
    case "forex": {
      const [from, to] = symbol.includes("/")
        ? symbol.split("/")
        : [symbol, "USD"];
      return fetchForexPriceData(from, to);
    }
    default:
      throw new Error(`Type de marche non supporte: ${marketType}`);
  }
}

export async function fetchTopCryptos(): Promise<PriceData[]> {
  // Utilise CoinGecko pour la liste top 10 + Binance pour les prix en temps reel
  const url = `${COINGECKO_BASE}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h`;

  const res = await fetch(url, { next: { revalidate: 120 } });
  if (!res.ok) return [];

  const data = await res.json();

  // Enrichir avec les prix Binance en temps reel
  const enriched = await Promise.allSettled(
    data.map(
      async (coin: {
        symbol: string;
        name: string;
        current_price: number;
        price_change_24h: number;
        price_change_percentage_24h: number;
        total_volume: number;
        market_cap: number;
        high_24h: number;
        low_24h: number;
      }) => {
        const binance = await fetchBinanceTicker24h(coin.symbol.toUpperCase());
        return {
          symbol: coin.symbol.toUpperCase(),
          name: coin.name,
          currentPrice: binance?.lastPrice ?? coin.current_price,
          priceChange24h: binance?.priceChange ?? coin.price_change_24h,
          priceChangePercent24h:
            binance?.priceChangePercent ?? coin.price_change_percentage_24h,
          volume24h: binance?.volume ?? coin.total_volume,
          marketCap: coin.market_cap,
          high24h: binance?.high ?? coin.high_24h,
          low24h: binance?.low ?? coin.low_24h,
          currency: "USD",
          marketType: "crypto" as MarketType,
          timestamp: Date.now(),
        };
      }
    )
  );

  return enriched
    .filter((r) => r.status === "fulfilled")
    .map((r) => (r as PromiseFulfilledResult<PriceData>).value);
}

export async function fetchHistoricalData(
  symbol: string,
  marketType: MarketType,
  days = 30
): Promise<Array<{ date: string; price: number; volume: number }>> {
  if (marketType === "crypto") {
    const coinId =
      COINGECKO_ID_MAP[symbol.toUpperCase()] || symbol.toLowerCase();
    const url = `${COINGECKO_BASE}/coins/${coinId}/market_chart?vs_currency=usd&days=${days}&interval=daily`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const data = await res.json();
    const prices: [number, number][] = data.prices || [];
    const volumes: [number, number][] = data.total_volumes || [];
    return prices.map((p, i) => ({
      date: new Date(p[0]).toISOString().split("T")[0],
      price: p[1],
      volume: volumes[i]?.[1] || 0,
    }));
  }
  return [];
}

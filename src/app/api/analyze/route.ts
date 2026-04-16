import { NextRequest, NextResponse } from "next/server";
import { fetchPriceData, fetchHistoricalData } from "@/lib/market-apis";
import { fetchMarketNews, fetchCryptoSpecificNews } from "@/lib/news";
import { analyzeMarket, buildHistoricalSummary } from "@/lib/gemini";
import { fetchAllMarketSignals } from "@/lib/market-signals";
import { fetchOHLCVCandles } from "@/lib/ohlcv-sources";
import { computeIndicators } from "@/lib/technical-indicators";
import { UserObjective } from "@/types";

export async function POST(request: NextRequest) {
  let objective: UserObjective;

  try {
    const body = await request.json();
    objective = body.objective;
  } catch {
    return NextResponse.json(
      { error: "Corps de requete invalide" },
      { status: 400 }
    );
  }

  if (!objective || !objective.assetSymbol || !objective.marketType) {
    return NextResponse.json(
      { error: "Objectif invalide: assetSymbol et marketType sont requis" },
      { status: 400 }
    );
  }

  try {
    const [priceData, history, news, marketSignals, candles] =
      await Promise.allSettled([
        fetchPriceData(objective.assetSymbol, objective.marketType),
        fetchHistoricalData(objective.assetSymbol, objective.marketType, 30),
        objective.marketType === "crypto"
          ? fetchCryptoSpecificNews(objective.assetSymbol)
          : fetchMarketNews(objective.assetSymbol),
        fetchAllMarketSignals(),
        fetchOHLCVCandles(objective.assetSymbol, objective.marketType),
      ]);

    if (priceData.status === "rejected") {
      return NextResponse.json(
        {
          error: `Impossible de recuperer les donnees de prix: ${
            priceData.reason instanceof Error
              ? priceData.reason.message
              : "Erreur inconnue"
          }`,
        },
        { status: 502 }
      );
    }

    const historicalData =
      history.status === "fulfilled" ? history.value : [];
    const newsData = news.status === "fulfilled" ? news.value : [];
    const signals =
      marketSignals.status === "fulfilled" ? marketSignals.value : undefined;
    const candleData = candles.status === "fulfilled" ? candles.value : [];

    const historicalSummary =
      historicalData.length > 0
        ? buildHistoricalSummary(historicalData)
        : undefined;

    // Calcul des indicateurs techniques depuis les bougies OHLCV
    const technicalIndicators =
      candleData.length >= 5 ? computeIndicators(candleData) : undefined;

    const result = await analyzeMarket(
      {
        objective,
        priceData: priceData.value,
        news: newsData,
      },
      historicalSummary,
      signals,
      technicalIndicators
    );

    return NextResponse.json({
      analysis: result,
      priceData: priceData.value,
      newsCount: newsData.length,
      marketSignals: signals,
      technicalIndicators,
      candleCount: candleData.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    console.error("Erreur d'analyse:", error);
    return NextResponse.json(
      { error: `Erreur lors de l'analyse: ${message}` },
      { status: 500 }
    );
  }
}

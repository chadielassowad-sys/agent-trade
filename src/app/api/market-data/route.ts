import { NextRequest, NextResponse } from "next/server";
import { fetchPriceData } from "@/lib/market-apis";
import { MarketType } from "@/types";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const marketType = searchParams.get("marketType") as MarketType | null;

  if (!symbol || !marketType) {
    return NextResponse.json(
      { error: "Paramètres manquants: symbol et marketType sont requis" },
      { status: 400 }
    );
  }

  const validMarketTypes: MarketType[] = ["crypto", "stocks", "forex"];
  if (!validMarketTypes.includes(marketType)) {
    return NextResponse.json(
      { error: "marketType invalide. Valeurs acceptées: crypto, stocks, forex" },
      { status: 400 }
    );
  }

  try {
    const priceData = await fetchPriceData(symbol, marketType);
    return NextResponse.json(priceData);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json(
      { error: `Impossible de récupérer les données: ${message}` },
      { status: 500 }
    );
  }
}

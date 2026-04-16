import { NextResponse } from "next/server";
import { fetchTopCryptos } from "@/lib/market-apis";

export async function GET() {
  try {
    const cryptos = await fetchTopCryptos();
    return NextResponse.json({ cryptos });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json(
      { error: `Impossible de récupérer la vue d'ensemble: ${message}` },
      { status: 500 }
    );
  }
}

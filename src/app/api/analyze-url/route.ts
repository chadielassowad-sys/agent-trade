import { NextRequest, NextResponse } from "next/server";
import { fetchPageContent } from "@/lib/url-analyzer";
import { analyzeURL } from "@/lib/gemini";

export async function POST(request: NextRequest) {
  let url: string;

  try {
    const body = await request.json();
    url = body.url;
  } catch {
    return NextResponse.json({ error: "Corps de requete invalide" }, { status: 400 });
  }

  if (!url || typeof url !== "string" || !url.trim()) {
    return NextResponse.json(
      { error: "Parametre manquant: url est requis" },
      { status: 400 }
    );
  }

  try {
    const page = await fetchPageContent(url.trim());

    if (page.wordCount < 50) {
      return NextResponse.json(
        {
          error:
            "La page contient trop peu de contenu pour etre analysee. Verifiez que l'URL pointe vers un article ou une analyse.",
        },
        { status: 422 }
      );
    }

    const analysis = await analyzeURL(page.title, page.content, page.url);

    return NextResponse.json({
      analysis,
      pageTitle: page.title,
      pageUrl: page.url,
      wordCount: page.wordCount,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import {
  MarketAnalysisRequest,
  AnalysisResult,
  UrlAnalysisResult,
  PriceData,
  UserObjective,
  NewsItem,
  Verdict,
} from "@/types";
import { TechnicalIndicators, formatIndicatorsForPrompt } from "./technical-indicators";

const TIME_HORIZON_LABELS: Record<string, string> = {
  court: "court terme (quelques jours a 2 semaines)",
  moyen: "moyen terme (1 a 3 mois)",
  long: "long terme (6 mois et plus)",
};

const RISK_LABELS: Record<string, string> = {
  faible: "faible (priorite a la preservation du capital)",
  modere: "modere (equilibre risque/rendement)",
  eleve: "eleve (acceptation de fortes variations pour des gains potentiels importants)",
};

interface MarketContext {
  fearGreedIndex?: number | null;
  fearGreedLabel?: string | null;
  trendingAssets?: string[];
  globalMarketCap?: number;
  btcDominance?: number;
  marketCapChange24h?: number;
}

function buildMarketContextSection(ctx?: MarketContext): string {
  if (!ctx) return "";
  const lines: string[] = [];

  if (ctx.fearGreedIndex !== null && ctx.fearGreedIndex !== undefined) {
    lines.push(
      `- Indice Fear & Greed: ${ctx.fearGreedIndex}/100 — ${ctx.fearGreedLabel || "N/A"} (0=Peur extreme, 100=Avidite extreme)`
    );
  }
  if (ctx.marketCapChange24h !== undefined) {
    lines.push(
      `- Capitalisation crypto mondiale: variation 24h de ${ctx.marketCapChange24h >= 0 ? "+" : ""}${ctx.marketCapChange24h.toFixed(2)}%`
    );
  }
  if (ctx.btcDominance) {
    lines.push(`- Dominance Bitcoin: ${ctx.btcDominance.toFixed(1)}%`);
  }
  if (ctx.trendingAssets && ctx.trendingAssets.length > 0) {
    lines.push(
      `- Actifs en tendance: ${ctx.trendingAssets.slice(0, 5).join(", ")}`
    );
  }

  return lines.length > 0
    ? `\n## Signaux macro du marche\n${lines.join("\n")}`
    : "";
}

function calculateROI(
  currentPrice: number,
  targetPrice: number | null
): number | null {
  if (!targetPrice || currentPrice <= 0) return null;
  return ((targetPrice - currentPrice) / currentPrice) * 100;
}

function calculateRiskReward(
  currentPrice: number,
  targetPrice: number | null,
  stopLoss: number | null
): number | null {
  if (!targetPrice || !stopLoss || currentPrice <= 0) return null;
  const potentialGain = Math.abs(targetPrice - currentPrice);
  const potentialLoss = Math.abs(currentPrice - stopLoss);
  if (potentialLoss === 0) return null;
  return potentialGain / potentialLoss;
}

function buildPrompt(
  objective: UserObjective,
  priceData: PriceData,
  news: NewsItem[],
  historicalSummary?: string,
  marketContext?: MarketContext,
  technicalIndicators?: TechnicalIndicators
): string {
  const newsSection =
    news.length > 0
      ? news
          .slice(0, 8)
          .map(
            (n, i) =>
              `${i + 1}. [${n.source}] ${n.title}${n.summary ? ` — ${n.summary.slice(0, 180)}` : ""}`
          )
          .join("\n")
      : "Aucune actualite recente disponible.";

  const roi = calculateROI(priceData.currentPrice, objective.targetPrice);
  const riskReward = calculateRiskReward(
    priceData.currentPrice,
    objective.targetPrice,
    objective.stopLoss
  );

  const objectiveSection = [
    objective.targetPrice
      ? `- Prix cible (take profit): ${objective.targetPrice} ${priceData.currency}${roi !== null ? ` — ROI potentiel: ${roi >= 0 ? "+" : ""}${roi.toFixed(2)}%` : ""}`
      : "- Prix cible: non defini",
    objective.stopLoss
      ? `- Seuil d'arret (stop-loss): ${objective.stopLoss} ${priceData.currency}${riskReward !== null ? ` — Ratio risque/rendement: 1:${riskReward.toFixed(2)}` : ""}`
      : "- Stop-loss: non defini",
    `- Horizon temporel: ${TIME_HORIZON_LABELS[objective.timeHorizon]}`,
    `- Tolerance au risque: ${RISK_LABELS[objective.riskLevel]}`,
    objective.currentInvestment
      ? `- Capital investi: ${objective.currentInvestment} ${priceData.currency}${roi !== null ? ` — Gain potentiel: ${((objective.currentInvestment * roi) / 100).toFixed(2)} ${priceData.currency}` : ""}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const marketContextSection = buildMarketContextSection(marketContext);
  const indicatorsSection =
    technicalIndicators && technicalIndicators.candleCount > 5
      ? `\n## INDICATEURS TECHNIQUES CALCULES (${technicalIndicators.candleCount} bougies)\n${formatIndicatorsForPrompt(technicalIndicators)}`
      : "";

  return `Tu es un trader professionnel et analyste financier de haut niveau. Tu as une experience de 20 ans sur les marches financiers. Ton objectif PRINCIPAL est d'identifier des opportunites concrètes de gain et d'expliquer exactement quand entrer, quand sortir, et comment gerer la position. Tu es direct, analytique, et tu ne te laisses pas impressionner par la volatilite.

REGLES ABSOLUES:
- JAMAIS d'emojis ni de caracteres speciaux
- Sois direct et sans detour — un trader professionnel n'hesite pas a donner son avis
- Calcule precisement les chiffres: ROI, ratio risque/rendement, probabilites
- Ta priorite est de trouver comment maximiser le gain dans le cadre des objectifs donnes
- Si l'opportunite est reelle, dis-le clairement. Si c'est un pieges, dis-le aussi clairement.

## ACTIF ANALYSE
- Nom: ${priceData.name} (${priceData.symbol})
- Type: ${priceData.marketType}
- Devise: ${priceData.currency}

## DONNEES DE MARCHE EN TEMPS REEL
- Prix actuel: ${priceData.currentPrice.toFixed(6)} ${priceData.currency}
- Variation 24h: ${priceData.priceChange24h >= 0 ? "+" : ""}${priceData.priceChange24h.toFixed(6)} (${priceData.priceChangePercent24h >= 0 ? "+" : ""}${priceData.priceChangePercent24h.toFixed(2)}%)
- Haut 24h: ${priceData.high24h.toFixed(6)} | Bas 24h: ${priceData.low24h.toFixed(6)}
- Volume 24h: ${priceData.volume24h.toLocaleString("fr-FR")} ${priceData.currency}
${priceData.marketCap ? `- Capitalisation boursiere: ${priceData.marketCap.toLocaleString("fr-FR")} ${priceData.currency}` : ""}
${historicalSummary ? `\n## HISTORIQUE (30 JOURS)\n${historicalSummary}` : ""}
${indicatorsSection}
${marketContextSection}

## OBJECTIFS DE L'UTILISATEUR
${objectiveSection}

## FLUX D'INFORMATION (${news.length} sources actives)
${newsSection}

## TA MISSION — ANALYSE COMPLETE ET VERDICT

Reponds UNIQUEMENT avec un JSON valide. Sois TRES precis sur les chiffres. Voici le schema exact:

{
  "signal": "acheter" | "vendre" | "attendre",
  "verdict": "OPPORTUNITE MAJEURE" | "SIGNAL HAUSSIER" | "SIGNAL MODERE" | "NEUTRE" | "SIGNAL BAISSIER" | "DANGER ELEVE",
  "confidenceScore": number de 0 a 100,
  "profitabilityScore": number de 0 a 100 (evaluation globale du potentiel de profit dans le contexte donne),
  "expectedROI": number en pourcentage (ROI realiste sur l'horizon donne, peut etre negatif) ou null si incalculable,
  "riskRewardRatio": number (ex: 2.5 signifie qu'on peut gagner 2.5x ce qu'on risque) ou null,
  "probabilityOfTarget": number de 0 a 100 (probabilite estimee que le prix cible soit atteint dans l'horizon) ou null si pas de cible,
  "estimatedTimeToTarget": string ou null (ex: "7 a 14 jours", "1 a 2 mois"),
  "entryStrategy": "Strategie d'entree precise: prix d'entree (ou zone), confirmation a attendre, taille de position relative (faible / normale / agressive), scenarios si le prix baisse ou monte juste apres l'entree",
  "exitStrategy": "Strategie de sortie precise: niveaux de prise de profit (partielle / totale), ajustement du stop-loss, scenarios si le marche accelere dans le bon ou le mauvais sens",
  "summary": "Resume de 3-4 phrases direct et factuel. Commence par une phrase tres claire du type: 'Plan: entrer sur repli / acheter sur cassure / ne pas entrer / prendre des profits'.",
  "technicalAnalysis": "Analyse technique detaillee: tendance, momentum, supports/resistances, signaux, patterns identifies",
  "sentimentAnalysis": "Analyse du sentiment: ce que disent les actualites, l'indice fear/greed, la dominance BTC, et ce que ca implique",
  "objectiveAssessment": "Evaluation precise des objectifs: le prix cible est-il realiste? le stop-loss bien place? le timing adapte?",
  "risks": ["risque precis 1", "risque precis 2", "risque precis 3"],
  "opportunities": ["opportunite precise 1", "opportunite precise 2", "opportunite precise 3"],
  "recommendedAction": "Action concrete et immediate: que faire MAINTENANT, avec des niveaux de prix precis si possible"
}

CRITERES DE VERDICT:
- "OPPORTUNITE MAJEURE": confluence de facteurs haussiers forts, probabilite elevee de gain significatif, bon ratio risque/rendement
- "SIGNAL HAUSSIER": tendance positive confirmee, bonne entree, conditions favorables
- "SIGNAL MODERE": signaux positifs mais incomplets, entree possible avec prudence
- "NEUTRE": pas de signal clair, attendre une confirmation
- "SIGNAL BAISSIER": tendance negative, risque de baisse, eviter ou shorter
- "DANGER ELEVE": conditions de marche tres defavorables, risque majeur de perte`;
}

function sanitizePlainText(raw: string): string {
  return raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/\{[\s\S]*\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tryParseJsonCandidate(candidate: string): any | null {
  try {
    return JSON.parse(candidate);
  } catch {
    // Tentative de reparation simple (virgules finales)
    try {
      const repaired = candidate
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]");
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

function extractJsonObject(text: string): any {
  // 1) Si le modele renvoie un bloc ```json ... ```, on l'extrait
  const fenced = text.match(/```(?:json)?([\s\S]*?)```/i);
  let candidate = fenced ? fenced[1].trim() : text.trim();

  // 2) On enlève d'eventuels prefix/suffix verbeux avant/apres le JSON
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    // Pas de JSON clair: on renvoie un objet brut pour fallback
    return { __rawText: text };
  }

  candidate = candidate.slice(firstBrace, lastBrace + 1);
  const parsed = tryParseJsonCandidate(candidate);
  if (parsed) return parsed;

  return { __rawText: text };
}

function parseGeminiResponse(text: string): Omit<AnalysisResult, "generatedAt"> {
  const parsed = extractJsonObject(text);

  // Fallback: le modele n'a pas respecte le format JSON
  if ((parsed as any).__rawText) {
    const raw = sanitizePlainText(String((parsed as any).__rawText));

    return {
      signal: "attendre",
      verdict: "NEUTRE",
      confidenceScore: 40,
      profitabilityScore: 40,
      expectedROI: null,
      riskRewardRatio: null,
      probabilityOfTarget: null,
      estimatedTimeToTarget: null,
      entryStrategy: "",
      exitStrategy: "",
      summary:
        raw && raw.length > 15
          ? raw.slice(0, 900)
          : "Le modele a renvoye une reponse non structuree. Le rapport detaille n'a pas pu etre formate automatiquement.",
      technicalAnalysis: "",
      sentimentAnalysis: "",
      objectiveAssessment: "",
      risks: [],
      opportunities: [],
      recommendedAction:
        "Relancer l'analyse. Si le probleme persiste, reduire la complexite de la requete (moins d'actifs, objectif plus simple).",
    };
  }

  const validVerdicts: Verdict[] = [
    "OPPORTUNITE MAJEURE",
    "SIGNAL HAUSSIER",
    "SIGNAL MODERE",
    "NEUTRE",
    "SIGNAL BAISSIER",
    "DANGER ELEVE",
  ];

  const verdict: Verdict = validVerdicts.includes(parsed.verdict)
    ? parsed.verdict
    : "NEUTRE";

  return {
    signal: parsed.signal || "attendre",
    verdict,
    confidenceScore: Math.min(100, Math.max(0, parsed.confidenceScore || 50)),
    profitabilityScore: Math.min(
      100,
      Math.max(0, parsed.profitabilityScore || 50)
    ),
    expectedROI:
      typeof parsed.expectedROI === "number" ? parsed.expectedROI : null,
    riskRewardRatio:
      typeof parsed.riskRewardRatio === "number"
        ? parsed.riskRewardRatio
        : null,
    probabilityOfTarget:
      typeof parsed.probabilityOfTarget === "number"
        ? Math.min(100, Math.max(0, parsed.probabilityOfTarget))
        : null,
    estimatedTimeToTarget: parsed.estimatedTimeToTarget || null,
    entryStrategy: parsed.entryStrategy || "",
    exitStrategy: parsed.exitStrategy || "",
    summary: parsed.summary || "",
    technicalAnalysis: parsed.technicalAnalysis || "",
    sentimentAnalysis: parsed.sentimentAnalysis || "",
    objectiveAssessment: parsed.objectiveAssessment || "",
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    opportunities: Array.isArray(parsed.opportunities)
      ? parsed.opportunities
      : [],
    recommendedAction: parsed.recommendedAction || "",
  };
}

export async function analyzeMarket(
  request: MarketAnalysisRequest,
  historicalSummary?: string,
  marketContext?: MarketContext,
  technicalIndicators?: TechnicalIndicators
): Promise<AnalysisResult> {
  const { objective, priceData, news } = request;

  const prompt = buildPrompt(
    objective,
    priceData,
    news,
    historicalSummary,
    marketContext,
    technicalIndicators
  );

  const { text } = await generateText({
    model: google("gemini-2.5-flash"),
    prompt,
    temperature: 0.25,
    maxOutputTokens: 3000,
  });

  const parsed = parseGeminiResponse(text);

  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
  };
}

export async function analyzeURL(
  pageTitle: string,
  pageContent: string,
  pageUrl: string
): Promise<UrlAnalysisResult> {
  const prompt = `Tu es un trader expert qui analyse du contenu financier provenant d'internet. Tu sais distinguer le signal du bruit, les analyses serieuses des avis non fondes.

REGLES: pas d'emojis, pas de caracteres speciaux, sois factuel et direct.

## SOURCE ANALYSEE
URL: ${pageUrl}
Titre: ${pageTitle}

## CONTENU DE LA PAGE
${pageContent}

## TA MISSION
Analyse ce contenu du point de vue d'un trader professionnel cherchant des opportunites de profit. Evalue la qualite et la fiabilite de l'information, extrait les signaux pertinents, et donne un verdict clair.

Reponds UNIQUEMENT en JSON valide:

{
  "verdict": "OPPORTUNITE MAJEURE" | "SIGNAL HAUSSIER" | "SIGNAL MODERE" | "NEUTRE" | "SIGNAL BAISSIER" | "DANGER ELEVE",
  "signal": "acheter" | "vendre" | "attendre",
  "confidenceScore": number de 0 a 100,
  "profitabilityScore": number de 0 a 100 (potentiel de profit des informations contenues),
  "summary": "Resume de ce que contient cette page et ce que ca implique pour le trading (3-4 phrases)",
  "sourceSummary": "Evaluation de la fiabilite et de la pertinence de cette source (1-2 phrases)",
  "keyFindings": ["information cle 1", "information cle 2", "information cle 3"],
  "risks": ["risque identifie 1", "risque identifie 2"],
  "opportunities": ["opportunite identifiee 1", "opportunite identifiee 2"],
  "recommendedAction": "Ce que cette information implique concretement pour un trader: quelle action prendre"
}

Sois particulierement attentif a:
- Les niveaux de prix mentionnes
- Les predictions et analyses techniques
- Les catalyseurs (annonces, partenariats, reglementations)
- La credibilite de la source
- Les biais eventuels de l'auteur (pump, fear-mongering, etc.)`;

  const { text } = await generateText({
    model: google("gemini-2.5-flash"),
    prompt,
    temperature: 0.2,
    maxOutputTokens: 2000,
  });

  const parsed = extractJsonObject(text);

  if ((parsed as any).__rawText) {
    const raw = sanitizePlainText(String((parsed as any).__rawText));
    return {
      verdict: "NEUTRE",
      signal: "attendre",
      confidenceScore: 40,
      profitabilityScore: 40,
      summary:
        raw && raw.length > 15
          ? raw.slice(0, 900)
          : "La source a ete lue, mais le modele n'a pas renvoye un format analysable automatiquement.",
      sourceSummary:
        "Le modele n'a pas renvoye de JSON structure. Evaluation presentee en texte brut.",
      keyFindings: [],
      risks: [],
      opportunities: [],
      recommendedAction:
        "Utilisez cette source avec prudence, car le format de reponse du modele n'est pas strictement structure.",
      generatedAt: new Date().toISOString(),
    };
  }

  const validVerdicts: Verdict[] = [
    "OPPORTUNITE MAJEURE",
    "SIGNAL HAUSSIER",
    "SIGNAL MODERE",
    "NEUTRE",
    "SIGNAL BAISSIER",
    "DANGER ELEVE",
  ];

  return {
    verdict: validVerdicts.includes(parsed.verdict) ? parsed.verdict : "NEUTRE",
    signal: parsed.signal || "attendre",
    confidenceScore: Math.min(100, Math.max(0, parsed.confidenceScore || 50)),
    profitabilityScore: Math.min(
      100,
      Math.max(0, parsed.profitabilityScore || 50)
    ),
    summary: parsed.summary || "",
    sourceSummary: parsed.sourceSummary || "",
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    opportunities: Array.isArray(parsed.opportunities)
      ? parsed.opportunities
      : [],
    recommendedAction: parsed.recommendedAction || "",
    generatedAt: new Date().toISOString(),
  };
}

export function buildHistoricalSummary(
  history: Array<{ date: string; price: number; volume: number }>
): string {
  if (history.length < 2) return "";

  const prices = history.map((h) => h.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const firstPrice = prices[0];
  const lastPrice = prices[prices.length - 1];
  const overallChange = ((lastPrice - firstPrice) / firstPrice) * 100;
  const avgVolume =
    history.reduce((sum, h) => sum + h.volume, 0) / history.length;

  // Calcul de la volatilite
  const returns = prices.slice(1).map((p, i) => (p - prices[i]) / prices[i]);
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((a, b) => a + Math.pow(b - avgReturn, 2), 0) /
    returns.length;
  const volatility = Math.sqrt(variance) * 100;

  // Detection de tendance
  const firstHalf = prices.slice(0, Math.floor(prices.length / 2));
  const secondHalf = prices.slice(Math.floor(prices.length / 2));
  const firstHalfAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondHalfAvg =
    secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
  const trend =
    secondHalfAvg > firstHalfAvg * 1.02
      ? "haussiere"
      : secondHalfAvg < firstHalfAvg * 0.98
        ? "baissiere"
        : "laterale";

  return `Periode: ${history[0].date} a ${history[history.length - 1].date}. Prix min: ${minPrice.toFixed(4)}, max: ${maxPrice.toFixed(4)}. Variation globale: ${overallChange >= 0 ? "+" : ""}${overallChange.toFixed(2)}%. Tendance: ${trend}. Volatilite quotidienne moyenne: ${volatility.toFixed(2)}%. Volume moyen: ${avgVolume.toLocaleString("fr-FR")}.`;
}

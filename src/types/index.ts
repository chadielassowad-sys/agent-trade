export type MarketType = "crypto" | "stocks" | "forex";

export type RiskLevel = "faible" | "modere" | "eleve";

export type TimeHorizon = "court" | "moyen" | "long";

export type Signal = "acheter" | "vendre" | "attendre";

export interface UserObjective {
  assetSymbol: string;
  assetName: string;
  marketType: MarketType;
  targetPrice: number | null;
  stopLoss: number | null;
  timeHorizon: TimeHorizon;
  riskLevel: RiskLevel;
  currentInvestment: number | null;
}

export interface PriceData {
  symbol: string;
  name: string;
  currentPrice: number;
  priceChange24h: number;
  priceChangePercent24h: number;
  volume24h: number;
  marketCap: number | null;
  high24h: number;
  low24h: number;
  currency: string;
  marketType: MarketType;
  timestamp: number;
}

export interface NewsItem {
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  url: string;
}

export interface MarketAnalysisRequest {
  objective: UserObjective;
  priceData: PriceData;
  news: NewsItem[];
}

export type Verdict =
  | "OPPORTUNITE MAJEURE"
  | "SIGNAL HAUSSIER"
  | "SIGNAL MODERE"
  | "NEUTRE"
  | "SIGNAL BAISSIER"
  | "DANGER ELEVE";

export interface AnalysisResult {
  signal: Signal;
  verdict: Verdict;
  confidenceScore: number;
  profitabilityScore: number;
  expectedROI: number | null;
  riskRewardRatio: number | null;
  probabilityOfTarget: number | null;
  estimatedTimeToTarget: string | null;
  entryStrategy: string;
  exitStrategy: string;
  summary: string;
  technicalAnalysis: string;
  sentimentAnalysis: string;
  objectiveAssessment: string;
  risks: string[];
  opportunities: string[];
  recommendedAction: string;
  generatedAt: string;
}

export interface UrlAnalysisResult {
  verdict: Verdict;
  signal: Signal;
  confidenceScore: number;
  profitabilityScore: number;
  summary: string;
  keyFindings: string[];
  risks: string[];
  opportunities: string[];
  recommendedAction: string;
  sourceSummary: string;
  generatedAt: string;
}

export interface MarketSignals {
  fearGreedIndex: number | null;
  fearGreedLabel: string | null;
  trendingAssets: string[];
}

export interface TrackedAsset {
  id: string;
  objective: UserObjective;
  lastAnalysis: AnalysisResult | null;
  lastPriceData: PriceData | null;
  analysisHistory: Array<{
    result: AnalysisResult;
    priceData: PriceData;
    timestamp: string;
  }>;
}

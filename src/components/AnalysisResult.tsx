"use client";

import { AnalysisResult as AnalysisResultType, PriceData, Signal, Verdict } from "@/types";

interface AnalysisResultProps {
  analysis: AnalysisResultType;
  priceData: PriceData;
  newsCount?: number;
}

const SIGNAL_CONFIG: Record<
  Signal,
  { label: string; color: string; bg: string; border: string }
> = {
  acheter: {
    label: "ACHETER",
    color: "text-emerald-400",
    bg: "bg-emerald-950",
    border: "border-emerald-800",
  },
  vendre: {
    label: "VENDRE",
    color: "text-red-400",
    bg: "bg-red-950",
    border: "border-red-800",
  },
  attendre: {
    label: "ATTENDRE",
    color: "text-amber-400",
    bg: "bg-amber-950",
    border: "border-amber-800",
  },
};

const VERDICT_CONFIG: Record<
  Verdict,
  { color: string; bg: string; border: string }
> = {
  "OPPORTUNITE MAJEURE": {
    color: "text-emerald-300",
    bg: "bg-emerald-950/80",
    border: "border-emerald-700",
  },
  "SIGNAL HAUSSIER": {
    color: "text-emerald-400",
    bg: "bg-emerald-950/50",
    border: "border-emerald-800",
  },
  "SIGNAL MODERE": {
    color: "text-sky-400",
    bg: "bg-sky-950/50",
    border: "border-sky-800",
  },
  NEUTRE: {
    color: "text-neutral-400",
    bg: "bg-neutral-900",
    border: "border-neutral-700",
  },
  "SIGNAL BAISSIER": {
    color: "text-orange-400",
    bg: "bg-orange-950/50",
    border: "border-orange-800",
  },
  "DANGER ELEVE": {
    color: "text-red-300",
    bg: "bg-red-950/80",
    border: "border-red-700",
  },
};

function ScoreBar({
  score,
  label,
  inverted = false,
}: {
  score: number;
  label: string;
  inverted?: boolean;
}) {
  let color: string;
  const effectiveScore = inverted ? 100 - score : score;
  if (effectiveScore >= 70) color = "bg-emerald-500";
  else if (effectiveScore >= 40) color = "bg-amber-500";
  else color = "bg-red-500";

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-neutral-500">{label}</span>
        <span className="text-xs font-semibold text-neutral-300">
          {score}/100
        </span>
      </div>
      <div className="h-1.5 bg-neutral-800">
        <div
          className={`h-full ${color} transition-all`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-neutral-800 pt-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
        {title}
      </h4>
      {children}
    </div>
  );
}

function formatPrice(price: number): string {
  if (price >= 1000)
    return price.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(4);
  return price.toFixed(6);
}

function cleanDisplayText(value: string): string {
  return value
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function MetricBox({
  label,
  value,
  sub,
  valueClass,
}: {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <div className="border border-neutral-800 bg-neutral-950 p-3">
      <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className={`text-base font-bold ${valueClass || "text-white"}`}>
        {value}
      </p>
      {sub && <p className="text-xs text-neutral-600 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function AnalysisResult({
  analysis,
  priceData,
  newsCount = 0,
}: AnalysisResultProps) {
  const signalConfig = SIGNAL_CONFIG[analysis.signal];
  const verdictConfig =
    VERDICT_CONFIG[analysis.verdict] || VERDICT_CONFIG["NEUTRE"];
  const pricePositive = priceData.priceChangePercent24h >= 0;

  const generatedDate = new Date(analysis.generatedAt).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="space-y-4">
      {/* Verdict principal */}
      <div
        className={`border-2 ${verdictConfig.border} ${verdictConfig.bg} p-5`}
      >
        <p className="text-xs text-neutral-500 uppercase tracking-widest mb-2">
          Verdict
        </p>
        <p className={`text-3xl font-black tracking-tight ${verdictConfig.color}`}>
          {analysis.verdict}
        </p>
        {analysis.estimatedTimeToTarget && (
          <p className="text-xs text-neutral-500 mt-2">
            Delai estime pour atteindre l&apos;objectif: {analysis.estimatedTimeToTarget}
          </p>
        )}
      </div>

      {/* Signal + confiance */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className={`border ${signalConfig.border} ${signalConfig.bg} p-4 text-center`}
        >
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Signal
          </p>
          <p className={`text-xl font-bold ${signalConfig.color}`}>
            {signalConfig.label}
          </p>
        </div>
        <div className="border border-neutral-800 p-4 text-center">
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Confiance
          </p>
          <p className="text-xl font-bold text-white">
            {analysis.confidenceScore}%
          </p>
        </div>
      </div>

      {/* Metriques financieres */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <MetricBox
          label="ROI potentiel"
          value={
            analysis.expectedROI !== null
              ? `${analysis.expectedROI >= 0 ? "+" : ""}${analysis.expectedROI.toFixed(1)}%`
              : "N/A"
          }
          valueClass={
            analysis.expectedROI === null
              ? "text-neutral-500"
              : analysis.expectedROI >= 0
                ? "text-emerald-400"
                : "text-red-400"
          }
          sub="sur l'horizon defini"
        />
        <MetricBox
          label="Ratio R/R"
          value={
            analysis.riskRewardRatio !== null
              ? `1 : ${analysis.riskRewardRatio.toFixed(2)}`
              : "N/A"
          }
          valueClass={
            analysis.riskRewardRatio === null
              ? "text-neutral-500"
              : analysis.riskRewardRatio >= 2
                ? "text-emerald-400"
                : analysis.riskRewardRatio >= 1
                  ? "text-amber-400"
                  : "text-red-400"
          }
          sub="risque / rendement"
        />
        <MetricBox
          label="Prob. objectif"
          value={
            analysis.probabilityOfTarget !== null
              ? `${analysis.probabilityOfTarget}%`
              : "N/A"
          }
          valueClass={
            analysis.probabilityOfTarget === null
              ? "text-neutral-500"
              : analysis.probabilityOfTarget >= 60
                ? "text-emerald-400"
                : analysis.probabilityOfTarget >= 35
                  ? "text-amber-400"
                  : "text-red-400"
          }
          sub="d'atteindre la cible"
        />
        <MetricBox
          label="Score profit"
          value={`${analysis.profitabilityScore}/100`}
          valueClass={
            analysis.profitabilityScore >= 65
              ? "text-emerald-400"
              : analysis.profitabilityScore >= 40
                ? "text-amber-400"
                : "text-red-400"
          }
          sub="potentiel de gain"
        />
      </div>

      {/* Prix actuels */}
      <div className="border border-neutral-800 p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Prix actuel
          </p>
          <p className="text-base font-semibold text-white">
            {formatPrice(priceData.currentPrice)}
          </p>
          <p className="text-xs text-neutral-500">{priceData.currency}</p>
        </div>
        <div>
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Variation 24h
          </p>
          <p
            className={`text-base font-semibold ${pricePositive ? "text-emerald-400" : "text-red-400"}`}
          >
            {pricePositive ? "+" : ""}
            {priceData.priceChangePercent24h.toFixed(2)}%
          </p>
          <p
            className={`text-xs ${pricePositive ? "text-emerald-600" : "text-red-600"}`}
          >
            {pricePositive ? "+" : ""}
            {formatPrice(priceData.priceChange24h)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Haut 24h
          </p>
          <p className="text-base font-semibold text-white">
            {formatPrice(priceData.high24h)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-1">
            Bas 24h
          </p>
          <p className="text-base font-semibold text-white">
            {formatPrice(priceData.low24h)}
          </p>
        </div>
      </div>

      {/* Scores */}
      <div className="border border-neutral-800 p-4 space-y-3">
        <ScoreBar score={analysis.confidenceScore} label="Niveau de confiance" />
        <ScoreBar
          score={analysis.profitabilityScore}
          label="Score de rentabilite"
        />
      </div>

      <Section title="Synthese">
        <p className="text-sm text-neutral-300 leading-relaxed">
          {cleanDisplayText(analysis.summary)}
        </p>
      </Section>

      {/* Stratégies d'entrée/sortie */}
      {(analysis.entryStrategy || analysis.exitStrategy) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {analysis.entryStrategy && (
            <div className="border border-emerald-900 bg-emerald-950/20 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-2">
                Strategie d&apos;entree
              </p>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {cleanDisplayText(analysis.entryStrategy)}
              </p>
            </div>
          )}
          {analysis.exitStrategy && (
            <div className="border border-red-900 bg-red-950/20 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-red-600 mb-2">
                Strategie de sortie
              </p>
              <p className="text-xs text-neutral-300 leading-relaxed">
                {cleanDisplayText(analysis.exitStrategy)}
              </p>
            </div>
          )}
        </div>
      )}

      <Section title="Analyse technique">
        <p className="text-sm text-neutral-300 leading-relaxed">
          {cleanDisplayText(analysis.technicalAnalysis)}
        </p>
      </Section>

      <Section title="Analyse de sentiment et macro">
        <p className="text-sm text-neutral-300 leading-relaxed">
          {cleanDisplayText(analysis.sentimentAnalysis)}
        </p>
        <p className="text-xs text-neutral-600 mt-1">
          Basee sur {newsCount} source{newsCount > 1 ? "s" : ""} d&apos;actualites + signaux macro
        </p>
      </Section>

      <Section title="Evaluation de vos objectifs">
        <p className="text-sm text-neutral-300 leading-relaxed">
          {cleanDisplayText(analysis.objectiveAssessment)}
        </p>
      </Section>

      {analysis.risks.length > 0 && (
        <Section title="Risques identifies">
          <ul className="space-y-1.5">
            {analysis.risks.map((risk, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-neutral-300"
              >
                <span className="text-red-500 flex-shrink-0 mt-0.5">—</span>
                {risk}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {analysis.opportunities.length > 0 && (
        <Section title="Opportunites detectees">
          <ul className="space-y-1.5">
            {analysis.opportunities.map((opp, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-neutral-300"
              >
                <span className="text-emerald-500 flex-shrink-0 mt-0.5">
                  +
                </span>
                {opp}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="border border-white/20 bg-white/5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-2">
          Action recommandee
        </p>
        <p className="text-sm text-white leading-relaxed font-medium">
          {cleanDisplayText(analysis.recommendedAction)}
        </p>
      </div>

      <p className="text-xs text-neutral-700 text-right">
        Analyse generee le {generatedDate}
      </p>

      <div className="border border-amber-900 bg-amber-950/30 p-3">
        <p className="text-xs text-amber-800 leading-relaxed">
          Avertissement: Cette analyse est generee par une IA a titre informatif uniquement. Elle ne constitue pas un conseil en investissement. Les marches sont volatils et tout investissement comporte un risque de perte en capital.
        </p>
      </div>
    </div>
  );
}

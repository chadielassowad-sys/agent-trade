"use client";

import { useState } from "react";
import { UrlAnalysisResult, Verdict, Signal } from "@/types";

interface UrlAnalyzerProps {
  onAnalysisComplete?: (result: UrlAnalysisResult, pageTitle: string, pageUrl: string) => void;
}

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

const SIGNAL_LABELS: Record<Signal, string> = {
  acheter: "ACHETER",
  vendre: "VENDRE",
  attendre: "ATTENDRE",
};

const SIGNAL_COLORS: Record<Signal, string> = {
  acheter: "text-emerald-400",
  vendre: "text-red-400",
  attendre: "text-amber-400",
};

const URL_EXAMPLES = [
  "https://coindesk.com/...",
  "https://tradingview.com/...",
  "https://decrypt.co/...",
  "https://cointelegraph.com/...",
];

export default function UrlAnalyzer({ onAnalysisComplete }: UrlAnalyzerProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    analysis: UrlAnalysisResult;
    pageTitle: string;
    pageUrl: string;
    wordCount: number;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/analyze-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Erreur lors de l'analyse");
      }

      setResult(data);
      onAnalysisComplete?.(data.analysis, data.pageTitle, data.pageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  const verdictCfg = result
    ? VERDICT_CONFIG[result.analysis.verdict] || VERDICT_CONFIG["NEUTRE"]
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-white mb-1">
          Analyser une source externe
        </h2>
        <p className="text-xs text-neutral-500">
          Collez le lien d&apos;un article, d&apos;une analyse ou d&apos;une page de trading.
          Le moteur IA lira le contenu et vous donnera un verdict avec un score de rentabilite.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
            URL a analyser
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError(null);
            }}
            placeholder="https://coindesk.com/bitcoin-analysis-..."
            className="w-full bg-neutral-900 border border-neutral-700 text-white px-3 py-2.5 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {URL_EXAMPLES.map((ex) => (
              <span
                key={ex}
                className="text-xs px-2 py-0.5 border border-neutral-800 text-neutral-700"
              >
                {ex}
              </span>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="w-full py-3 bg-white text-black text-sm font-semibold uppercase tracking-wider hover:bg-neutral-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Lecture et analyse en cours..." : "Analyser cette source"}
        </button>
      </form>

      {error && (
        <div className="border border-red-900 bg-red-950/30 p-3">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {loading && (
        <div className="border border-neutral-800 p-6 text-center space-y-2">
          <div className="flex justify-center gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 bg-white animate-pulse"
                style={{ animationDelay: `${i * 200}ms` }}
              />
            ))}
          </div>
          <p className="text-xs text-neutral-500">
            Lecture de la page en cours...
          </p>
          <p className="text-xs text-neutral-700">
            Le moteur IA analyse le contenu et genere le verdict
          </p>
        </div>
      )}

      {result && verdictCfg && (
        <div className="space-y-4">
          <div className="border border-neutral-800 p-3">
            <p className="text-xs text-neutral-600 mb-0.5">Source analysee</p>
            <p className="text-sm text-white font-medium truncate">
              {result.pageTitle || result.pageUrl}
            </p>
            <p className="text-xs text-neutral-600 mt-0.5 truncate">
              {result.pageUrl}
            </p>
            <p className="text-xs text-neutral-700 mt-1">
              {result.wordCount.toLocaleString("fr-FR")} mots lus
            </p>
          </div>

          <div
            className={`border-2 ${verdictCfg.border} ${verdictCfg.bg} p-5`}
          >
            <p className="text-xs text-neutral-500 uppercase tracking-widest mb-2">
              Verdict
            </p>
            <p
              className={`text-2xl font-black tracking-tight ${verdictCfg.color}`}
            >
              {result.analysis.verdict}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="border border-neutral-800 bg-neutral-950 p-3 text-center">
              <p className="text-xs text-neutral-500 mb-1">Signal</p>
              <p
                className={`text-base font-bold ${SIGNAL_COLORS[result.analysis.signal]}`}
              >
                {SIGNAL_LABELS[result.analysis.signal]}
              </p>
            </div>
            <div className="border border-neutral-800 bg-neutral-950 p-3 text-center">
              <p className="text-xs text-neutral-500 mb-1">Confiance</p>
              <p className="text-base font-bold text-white">
                {result.analysis.confidenceScore}%
              </p>
            </div>
            <div className="border border-neutral-800 bg-neutral-950 p-3 text-center">
              <p className="text-xs text-neutral-500 mb-1">Score profit</p>
              <p
                className={`text-base font-bold ${
                  result.analysis.profitabilityScore >= 65
                    ? "text-emerald-400"
                    : result.analysis.profitabilityScore >= 40
                      ? "text-amber-400"
                      : "text-red-400"
                }`}
              >
                {result.analysis.profitabilityScore}/100
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
              Evaluation de la source
            </p>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {result.analysis.sourceSummary}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
              Synthese
            </p>
            <p className="text-sm text-neutral-300 leading-relaxed">
              {result.analysis.summary}
            </p>
          </div>

          {result.analysis.keyFindings.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                Points cles identifies
              </p>
              <ul className="space-y-1.5">
                {result.analysis.keyFindings.map((f, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-neutral-300"
                  >
                    <span className="text-neutral-600 flex-shrink-0 mt-0.5">
                      {i + 1}.
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.analysis.opportunities.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                Opportunites
              </p>
              <ul className="space-y-1.5">
                {result.analysis.opportunities.map((opp, i) => (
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
            </div>
          )}

          {result.analysis.risks.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
                Risques
              </p>
              <ul className="space-y-1.5">
                {result.analysis.risks.map((risk, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-neutral-300"
                  >
                    <span className="text-red-500 flex-shrink-0 mt-0.5">
                      —
                    </span>
                    {risk}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border border-white/20 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-2">
              Action recommandee
            </p>
            <p className="text-sm text-white leading-relaxed font-medium">
              {result.analysis.recommendedAction}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

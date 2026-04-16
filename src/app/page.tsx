"use client";

import { useState, useCallback, useEffect } from "react";
import ObjectiveForm from "@/components/ObjectiveForm";
import AnalysisResult from "@/components/AnalysisResult";
import MarketOverview from "@/components/MarketOverview";
import TrackedAssetCard from "@/components/TrackedAssetCard";
import UrlAnalyzer from "@/components/UrlAnalyzer";
import {
  TrackedAsset,
  UserObjective,
  AnalysisResult as AnalysisResultType,
  PriceData,
} from "@/types";

type Tab = "nouvelle-analyse" | "analyser-url" | "actifs-suivis" | "marche";

let assetIdCounter = 0;

export default function HomePage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("nouvelle-analyse");
  const [trackedAssets, setTrackedAssets] = useState<TrackedAsset[]>([]);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [currentAnalysis, setCurrentAnalysis] = useState<{
    result: AnalysisResultType;
    priceData: PriceData;
    newsCount: number;
    assetId: string;
  } | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("trading_agent_auth");
      if (stored === "ok") {
        setIsAuthorized(true);
      }
    } catch {
      // ignore
    } finally {
      setAuthChecked(true);
    }
  }, []);

  function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    const expected = "rajawi92";
    if (password === expected) {
      try {
        window.localStorage.setItem("trading_agent_auth", "ok");
      } catch {
        // ignore storage errors
      }
      setIsAuthorized(true);
      setAuthError(null);
      setPassword("");
      return;
    }
    setAuthError("Mot de passe incorrect.");
  }

  const runAnalysis = useCallback(
    async (
      objective: UserObjective,
      assetId: string
    ): Promise<{
      result: AnalysisResultType;
      priceData: PriceData;
      newsCount: number;
    } | null> => {
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ objective }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Erreur lors de l'analyse");
        }

        return {
          result: data.analysis,
          priceData: data.priceData,
          newsCount: data.newsCount || 0,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur inconnue";
        setError(message);
        return null;
      }
    },
    []
  );

  const handleNewAnalysis = useCallback(
    async (objective: UserObjective) => {
      setGlobalLoading(true);
      setError(null);
      setCurrentAnalysis(null);

      const newId = `asset-${++assetIdCounter}`;

      setTrackedAssets((prev) => [
        {
          id: newId,
          objective,
          lastAnalysis: null,
          lastPriceData: null,
          analysisHistory: [],
        },
        ...prev,
      ]);

      const analysisData = await runAnalysis(objective, newId);

      if (analysisData) {
        setTrackedAssets((prev) =>
          prev.map((a) =>
            a.id === newId
              ? {
                  ...a,
                  lastAnalysis: analysisData.result,
                  lastPriceData: analysisData.priceData,
                  analysisHistory: [
                    {
                      result: analysisData.result,
                      priceData: analysisData.priceData,
                      timestamp: new Date().toISOString(),
                    },
                  ],
                }
              : a
          )
        );
        setCurrentAnalysis({ ...analysisData, assetId: newId });
        setActiveTab("actifs-suivis");
      }

      setGlobalLoading(false);
    },
    [runAnalysis]
  );

  const handleAnalyzeExisting = useCallback(
    async (id: string) => {
      const asset = trackedAssets.find((a) => a.id === id);
      if (!asset) return;

      setLoadingIds((prev) => new Set(prev).add(id));
      setError(null);

      const analysisData = await runAnalysis(asset.objective, id);

      if (analysisData) {
        setTrackedAssets((prev) =>
          prev.map((a) =>
            a.id === id
              ? {
                  ...a,
                  lastAnalysis: analysisData.result,
                  lastPriceData: analysisData.priceData,
                  analysisHistory: [
                    {
                      result: analysisData.result,
                      priceData: analysisData.priceData,
                      timestamp: new Date().toISOString(),
                    },
                    ...a.analysisHistory,
                  ].slice(0, 10),
                }
              : a
          )
        );
        setCurrentAnalysis({ ...analysisData, assetId: id });
      }

      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
    [trackedAssets, runAnalysis]
  );

  const handleRemoveAsset = useCallback((id: string) => {
    setTrackedAssets((prev) => prev.filter((a) => a.id !== id));
    setCurrentAnalysis((prev) => (prev?.assetId === id ? null : prev));
  }, []);

  const selectedAsset = currentAnalysis
    ? trackedAssets.find((a) => a.id === currentAnalysis.assetId)
    : null;

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "nouvelle-analyse", label: "Nouvelle analyse" },
    { id: "analyser-url", label: "Analyser une URL" },
    {
      id: "actifs-suivis",
      label: "Actifs suivis",
      count: trackedAssets.length || undefined,
    },
    { id: "marche", label: "Marche" },
  ];

  if (!authChecked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-xs text-neutral-500">
          Initialisation de l&apos;agent...
        </p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="w-full max-w-sm border border-neutral-800 bg-neutral-950 p-6 space-y-4">
          <div>
            <h1 className="text-sm font-semibold text-white mb-1">
              Acces protege
            </h1>
            <p className="text-xs text-neutral-500">
              Entrez le mot de passe pour acceder au tableau de bord
              d&apos;analyse de marche.
            </p>
          </div>
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setAuthError(null);
                }}
                className="w-full bg-neutral-900 border border-neutral-700 text-white px-3 py-2 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors"
                placeholder="Mot de passe requis"
                autoComplete="current-password"
              />
              {authError && (
                <p className="text-xs text-red-400 mt-1">{authError}</p>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-white text-black text-xs font-semibold uppercase tracking-wider hover:bg-neutral-200 transition-colors"
            >
              Entrer
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8 sm:pb-12">
      <div className="flex border-b border-neutral-800 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 -mb-px whitespace-nowrap ${
              activeTab === tab.id
                ? "border-white text-white"
                : "border-transparent text-neutral-500 hover:text-neutral-300"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-2 text-neutral-600">({tab.count})</span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="border border-red-900 bg-red-950/30 p-3 flex items-start justify-between gap-2">
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-700 hover:text-red-400 transition-colors text-xs flex-shrink-0"
          >
            Fermer
          </button>
        </div>
      )}

      {activeTab === "nouvelle-analyse" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-white mb-1">
                Configurer vos objectifs
              </h2>
              <p className="text-xs text-neutral-500">
                Definissez votre actif et vos criteres. L&apos;IA analysera le
                marche, les donnees macro, et evaluera si votre objectif est
                atteignable.
              </p>
            </div>
            <ObjectiveForm
              onSubmit={handleNewAnalysis}
              isLoading={globalLoading}
            />
          </div>

          <div>
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-white mb-1">
                Sources et donnees utilisees
              </h2>
              <p className="text-xs text-neutral-500">
                L&apos;agent aggregate plusieurs sources fiables avant de
                solliciter le moteur IA pour l&apos;analyse.
              </p>
            </div>
            <div className="space-y-3">
              {[
                {
                  step: "01",
                  title: "Prix en temps reel",
                  desc: "CoinGecko (crypto), Alpha Vantage (actions/forex) — historique 30 jours inclus.",
                },
                {
                  step: "02",
                  title: "Signaux macro",
                  desc: "Indice Fear & Greed, dominance Bitcoin, capitalisation mondiale, tendances.",
                },
                {
                  step: "03",
                  title: "Actualites financieres",
                  desc: "CoinDesk, Reuters, MarketWatch — flux RSS en temps reel.",
                },
                {
                  step: "04",
                  title: "Analyse IA avancee",
                  desc: "Verdict, signal, ROI estime, ratio risque/rendement, probabilite d'objectif, strategies d'entree et sortie.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex gap-4 border border-neutral-900 p-3"
                >
                  <span className="text-xs font-bold text-neutral-700 w-6 flex-shrink-0">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-neutral-300">
                      {item.title}
                    </p>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "analyser-url" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <UrlAnalyzer />
          </div>
          <div>
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-white mb-1">
                Comment fonctionne l&apos;analyse d&apos;URL
              </h2>
              <p className="text-xs text-neutral-500">
                L&apos;agent lit le contenu de la page et l&apos;analyse
                comme le ferait un trader professionnel.
              </p>
            </div>
            <div className="space-y-3">
              {[
                {
                  step: "01",
                  title: "Lecture de la page",
                  desc: "Le serveur recupere le contenu HTML de l'URL et extrait le texte.",
                },
                {
                  step: "02",
                  title: "Evaluation de la source",
                  desc: "Le moteur IA evalue la credibilite et les biais potentiels de la source.",
                },
                {
                  step: "03",
                  title: "Extraction des signaux",
                  desc: "Niveaux de prix mentionnes, catalyseurs, predictions, risques identifies.",
                },
                {
                  step: "04",
                  title: "Verdict et score",
                  desc: "Verdict clair, signal de trading, score de rentabilite et action recommandee.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex gap-4 border border-neutral-900 p-3"
                >
                  <span className="text-xs font-bold text-neutral-700 w-6 flex-shrink-0">
                    {item.step}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-neutral-300">
                      {item.title}
                    </p>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 border border-neutral-800 p-3">
              <p className="text-xs font-semibold text-neutral-400 mb-2">
                Sources recommandees
              </p>
              <ul className="space-y-1">
                {[
                  "coindesk.com — analyses Bitcoin et crypto",
                  "cointelegraph.com — actualites et analyses",
                  "tradingview.com — analyses techniques",
                  "decrypt.co — crypto news",
                  "investing.com — actions et forex",
                  "reuters.com/business — actualites financieres",
                ].map((s) => (
                  <li key={s} className="text-xs text-neutral-600">
                    — {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {activeTab === "actifs-suivis" && (
        <div>
          {trackedAssets.length === 0 ? (
            <div className="border border-neutral-900 p-8 text-center">
              <p className="text-sm text-neutral-500 mb-2">
                Aucun actif suivi pour le moment
              </p>
              <p className="text-xs text-neutral-700">
                Lancez une nouvelle analyse pour commencer a suivre un actif.
              </p>
              <button
                onClick={() => setActiveTab("nouvelle-analyse")}
                className="mt-4 text-xs text-white border border-neutral-700 px-4 py-2 hover:bg-neutral-900 transition-colors"
              >
                Nouvelle analyse
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1 space-y-3">
                <p className="text-xs text-neutral-600 uppercase tracking-wider">
                  {trackedAssets.length} actif
                  {trackedAssets.length > 1 ? "s" : ""} suivi
                  {trackedAssets.length > 1 ? "s" : ""}
                </p>
                {trackedAssets.map((asset) => (
                  <TrackedAssetCard
                    key={asset.id}
                    asset={asset}
                    onAnalyze={handleAnalyzeExisting}
                    onRemove={handleRemoveAsset}
                    isLoading={loadingIds.has(asset.id)}
                  />
                ))}
              </div>

              <div className="lg:col-span-2">
                {currentAnalysis && selectedAsset ? (
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          {selectedAsset.objective.assetSymbol} — Rapport
                          d&apos;analyse
                        </h3>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {selectedAsset.analysisHistory.length} analyse
                          {selectedAsset.analysisHistory.length > 1 ? "s" : ""}{" "}
                          dans l&apos;historique
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          handleAnalyzeExisting(currentAnalysis.assetId)
                        }
                        disabled={loadingIds.has(currentAnalysis.assetId)}
                        className="text-xs text-neutral-500 border border-neutral-800 px-3 py-1.5 hover:text-white hover:border-neutral-600 transition-colors disabled:opacity-40"
                      >
                        {loadingIds.has(currentAnalysis.assetId)
                          ? "Analyse..."
                          : "Rafraichir"}
                      </button>
                    </div>
                    <AnalysisResult
                      analysis={currentAnalysis.result}
                      priceData={currentAnalysis.priceData}
                      newsCount={currentAnalysis.newsCount}
                    />
                  </div>
                ) : (
                  <div className="border border-neutral-900 p-8 text-center h-full flex items-center justify-center">
                    <div>
                      <p className="text-sm text-neutral-500">
                        Selectionnez un actif et cliquez sur Analyser
                      </p>
                      <p className="text-xs text-neutral-700 mt-1">
                        Le rapport complet s&apos;affichera ici
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "marche" && (
        <div className="max-w-2xl">
          <MarketOverview />
        </div>
      )}
    </div>
  );
}

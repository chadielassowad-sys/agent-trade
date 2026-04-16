"use client";

import { useState } from "react";
import { UserObjective, MarketType, RiskLevel, TimeHorizon } from "@/types";

interface ObjectiveFormProps {
  onSubmit: (objective: UserObjective) => void;
  isLoading?: boolean;
  initialValues?: Partial<UserObjective>;
}

const MARKET_TYPE_LABELS: Record<MarketType, string> = {
  crypto: "Crypto-monnaie",
  stocks: "Action (bourse)",
  forex: "Devise (Forex)",
};

const RISK_LABELS: Record<RiskLevel, string> = {
  faible: "Faible — priorité à la sécurité du capital",
  modere: "Modere — equilibre risque et rendement",
  eleve: "Eleve — acceptation de fortes variations",
};

const TIME_HORIZON_LABELS: Record<TimeHorizon, string> = {
  court: "Court terme — quelques jours a 2 semaines",
  moyen: "Moyen terme — 1 a 3 mois",
  long: "Long terme — 6 mois et plus",
};

const CRYPTO_EXAMPLES = ["BTC", "ETH", "SOL", "BNB", "ADA", "XRP"];
const STOCK_EXAMPLES = ["AAPL", "TSLA", "MSFT", "NVDA", "AMZN"];
const FOREX_EXAMPLES = ["EUR/USD", "GBP/USD", "USD/JPY", "EUR/GBP"];

export default function ObjectiveForm({
  onSubmit,
  isLoading = false,
  initialValues,
}: ObjectiveFormProps) {
  const [form, setForm] = useState<{
    assetSymbol: string;
    assetName: string;
    marketType: MarketType;
    targetPrice: string;
    stopLoss: string;
    timeHorizon: TimeHorizon;
    riskLevel: RiskLevel;
    currentInvestment: string;
  }>({
    assetSymbol: initialValues?.assetSymbol || "",
    assetName: initialValues?.assetName || "",
    marketType: initialValues?.marketType || "crypto",
    targetPrice: initialValues?.targetPrice?.toString() || "",
    stopLoss: initialValues?.stopLoss?.toString() || "",
    timeHorizon: initialValues?.timeHorizon || "moyen",
    riskLevel: initialValues?.riskLevel || "modere",
    currentInvestment: initialValues?.currentInvestment?.toString() || "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const examples =
    form.marketType === "crypto"
      ? CRYPTO_EXAMPLES
      : form.marketType === "stocks"
        ? STOCK_EXAMPLES
        : FOREX_EXAMPLES;

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

    if (!form.assetSymbol.trim()) {
      newErrors.assetSymbol = "Le symbole de l'actif est requis";
    }

    if (
      form.targetPrice &&
      (isNaN(parseFloat(form.targetPrice)) || parseFloat(form.targetPrice) <= 0)
    ) {
      newErrors.targetPrice = "Le prix cible doit etre un nombre positif";
    }

    if (
      form.stopLoss &&
      (isNaN(parseFloat(form.stopLoss)) || parseFloat(form.stopLoss) <= 0)
    ) {
      newErrors.stopLoss = "Le stop-loss doit etre un nombre positif";
    }

    if (
      form.currentInvestment &&
      (isNaN(parseFloat(form.currentInvestment)) ||
        parseFloat(form.currentInvestment) <= 0)
    ) {
      newErrors.currentInvestment =
        "Le capital investi doit etre un nombre positif";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    const objective: UserObjective = {
      assetSymbol: form.assetSymbol.trim().toUpperCase(),
      assetName:
        form.assetName.trim() || form.assetSymbol.trim().toUpperCase(),
      marketType: form.marketType,
      targetPrice: form.targetPrice ? parseFloat(form.targetPrice) : null,
      stopLoss: form.stopLoss ? parseFloat(form.stopLoss) : null,
      timeHorizon: form.timeHorizon,
      riskLevel: form.riskLevel,
      currentInvestment: form.currentInvestment
        ? parseFloat(form.currentInvestment)
        : null,
    };

    onSubmit(objective);
  }

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 sm:col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
            Type de marche
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["crypto", "stocks", "forex"] as MarketType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setField("marketType", type);
                  setField("assetSymbol", "");
                }}
                className={`py-2 px-3 text-xs font-medium border transition-colors ${
                  form.marketType === type
                    ? "bg-white text-black border-white"
                    : "bg-transparent text-neutral-400 border-neutral-700 hover:border-neutral-500 hover:text-neutral-300"
                }`}
              >
                {MARKET_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
            Symbole de l&apos;actif
          </label>
          <input
            type="text"
            value={form.assetSymbol}
            onChange={(e) => setField("assetSymbol", e.target.value)}
            placeholder={
              form.marketType === "forex" ? "Ex: EUR/USD" : "Ex: BTC"
            }
            className={`w-full bg-neutral-900 border text-white px-3 py-2 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors ${
              errors.assetSymbol ? "border-red-500" : "border-neutral-700"
            }`}
          />
          {errors.assetSymbol && (
            <p className="text-red-400 text-xs mt-1">{errors.assetSymbol}</p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setField("assetSymbol", ex)}
                className="text-xs px-2 py-0.5 border border-neutral-700 text-neutral-500 hover:text-neutral-300 hover:border-neutral-500 transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
            Prix cible (take profit)
          </label>
          <input
            type="number"
            value={form.targetPrice}
            onChange={(e) => setField("targetPrice", e.target.value)}
            placeholder="Optionnel — ex: 75000"
            step="any"
            min="0"
            className={`w-full bg-neutral-900 border text-white px-3 py-2 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors ${
              errors.targetPrice ? "border-red-500" : "border-neutral-700"
            }`}
          />
          {errors.targetPrice && (
            <p className="text-red-400 text-xs mt-1">{errors.targetPrice}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
            Stop-loss
          </label>
          <input
            type="number"
            value={form.stopLoss}
            onChange={(e) => setField("stopLoss", e.target.value)}
            placeholder="Optionnel — ex: 55000"
            step="any"
            min="0"
            className={`w-full bg-neutral-900 border text-white px-3 py-2 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors ${
              errors.stopLoss ? "border-red-500" : "border-neutral-700"
            }`}
          />
          {errors.stopLoss && (
            <p className="text-red-400 text-xs mt-1">{errors.stopLoss}</p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
          Capital investi (USD)
        </label>
        <input
          type="number"
          value={form.currentInvestment}
          onChange={(e) => setField("currentInvestment", e.target.value)}
          placeholder="Optionnel — montant investi sur cet actif"
          step="any"
          min="0"
          className={`w-full bg-neutral-900 border text-white px-3 py-2 text-sm placeholder-neutral-600 focus:outline-none focus:border-white transition-colors ${
            errors.currentInvestment ? "border-red-500" : "border-neutral-700"
          }`}
        />
        {errors.currentInvestment && (
          <p className="text-red-400 text-xs mt-1">{errors.currentInvestment}</p>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
          Horizon temporel
        </label>
        <div className="space-y-1.5">
          {(["court", "moyen", "long"] as TimeHorizon[]).map((horizon) => (
            <label
              key={horizon}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <div
                className={`w-3.5 h-3.5 border flex-shrink-0 flex items-center justify-center transition-colors ${
                  form.timeHorizon === horizon
                    ? "border-white bg-white"
                    : "border-neutral-600 group-hover:border-neutral-400"
                }`}
                onClick={() => setField("timeHorizon", horizon)}
              >
                {form.timeHorizon === horizon && (
                  <div className="w-1.5 h-1.5 bg-black" />
                )}
              </div>
              <span
                className={`text-sm transition-colors ${
                  form.timeHorizon === horizon
                    ? "text-white"
                    : "text-neutral-500 group-hover:text-neutral-300"
                }`}
                onClick={() => setField("timeHorizon", horizon)}
              >
                {TIME_HORIZON_LABELS[horizon]}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
          Tolerance au risque
        </label>
        <div className="space-y-1.5">
          {(["faible", "modere", "eleve"] as RiskLevel[]).map((risk) => (
            <label
              key={risk}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <div
                className={`w-3.5 h-3.5 border flex-shrink-0 flex items-center justify-center transition-colors ${
                  form.riskLevel === risk
                    ? "border-white bg-white"
                    : "border-neutral-600 group-hover:border-neutral-400"
                }`}
                onClick={() => setField("riskLevel", risk)}
              >
                {form.riskLevel === risk && (
                  <div className="w-1.5 h-1.5 bg-black" />
                )}
              </div>
              <span
                className={`text-sm transition-colors ${
                  form.riskLevel === risk
                    ? "text-white"
                    : "text-neutral-500 group-hover:text-neutral-300"
                }`}
                onClick={() => setField("riskLevel", risk)}
              >
                {RISK_LABELS[risk]}
              </span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full py-3 bg-white text-black text-sm font-semibold uppercase tracking-wider hover:bg-neutral-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isLoading ? "Analyse en cours..." : "Lancer l'analyse"}
      </button>
    </form>
  );
}

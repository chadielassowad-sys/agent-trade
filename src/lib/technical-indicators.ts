export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalIndicators {
  rsi14: number | null;
  sma20: number | null;
  sma50: number | null;
  ema12: number | null;
  ema26: number | null;
  macd: number | null;
  macdSignal: number | null;
  macdHistogram: number | null;
  bollingerUpper: number | null;
  bollingerMiddle: number | null;
  bollingerLower: number | null;
  bollingerWidth: number | null;
  atr14: number | null;
  volumeSma20: number | null;
  trend: "haussier" | "baissier" | "lateral";
  priceVsSma20: number | null;
  priceVsSma50: number | null;
  support: number | null;
  resistance: number | null;
  candleCount: number;
}

function calcSMA(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function calcEMA(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;

  const changes = closes.slice(1).map((c, i) => c - closes[i]);
  const gains = changes.map((c) => (c > 0 ? c : 0));
  const losses = changes.map((c) => (c < 0 ? Math.abs(c) : 0));

  const initialGains = gains.slice(0, period);
  const initialLosses = losses.slice(0, period);
  let avgGain = initialGains.reduce((a, b) => a + b, 0) / period;
  let avgLoss = initialLosses.reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < changes.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcBollingerBands(
  closes: number[],
  period = 20
): { upper: number; middle: number; lower: number; width: number } | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const middle = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((a, b) => a + Math.pow(b - middle, 2), 0) / period;
  const stddev = Math.sqrt(variance);
  const upper = middle + 2 * stddev;
  const lower = middle - 2 * stddev;
  const width = middle > 0 ? ((upper - lower) / middle) * 100 : 0;
  return { upper, middle, lower, width };
}

function calcATR(candles: Candle[], period = 14): number | null {
  if (candles.length < period + 1) return null;

  const trueRanges = candles.slice(1).map((c, i) => {
    const prev = candles[i];
    const hl = c.high - c.low;
    const hc = Math.abs(c.high - prev.close);
    const lc = Math.abs(c.low - prev.close);
    return Math.max(hl, hc, lc);
  });

  const initial = trueRanges.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let atr = initial;
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }
  return atr;
}

function detectSupportResistance(
  candles: Candle[],
  currentPrice: number
): { support: number; resistance: number } {
  const lows = candles.map((c) => c.low);
  const highs = candles.map((c) => c.high);

  const sortedLows = [...lows].sort((a, b) => a - b);
  const sortedHighs = [...highs].sort((a, b) => a - b);

  // Support = plus haut des creux sous le prix actuel
  const supportCandidates = sortedLows.filter((v) => v < currentPrice);
  const support =
    supportCandidates.length > 0
      ? supportCandidates[supportCandidates.length - 1]
      : sortedLows[0];

  // Resistance = plus bas des sommets au-dessus du prix actuel
  const resistanceCandidates = sortedHighs.filter((v) => v > currentPrice);
  const resistance =
    resistanceCandidates.length > 0 ? resistanceCandidates[0] : sortedHighs[sortedHighs.length - 1];

  return { support, resistance };
}

export function computeIndicators(candles: Candle[]): TechnicalIndicators {
  if (candles.length < 5) {
    return {
      rsi14: null,
      sma20: null,
      sma50: null,
      ema12: null,
      ema26: null,
      macd: null,
      macdSignal: null,
      macdHistogram: null,
      bollingerUpper: null,
      bollingerMiddle: null,
      bollingerLower: null,
      bollingerWidth: null,
      atr14: null,
      volumeSma20: null,
      trend: "lateral",
      priceVsSma20: null,
      priceVsSma50: null,
      support: null,
      resistance: null,
      candleCount: candles.length,
    };
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const currentPrice = closes[closes.length - 1];

  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);

  let macd: number | null = null;
  let macdSignal: number | null = null;
  let macdHistogram: number | null = null;

  if (ema12 !== null && ema26 !== null) {
    macd = ema12 - ema26;
    // Signal line: EMA9 of MACD values
    if (closes.length >= 35) {
      const macdSeries: number[] = [];
      const k12 = 2 / 13;
      const k26 = 2 / 27;
      let e12 = closes.slice(0, 12).reduce((a, b) => a + b, 0) / 12;
      let e26 = closes.slice(0, 26).reduce((a, b) => a + b, 0) / 26;
      for (let i = 12; i < 26; i++) {
        e12 = closes[i] * k12 + e12 * (1 - k12);
      }
      for (let i = 26; i < closes.length; i++) {
        e12 = closes[i] * k12 + e12 * (1 - k12);
        e26 = closes[i] * k26 + e26 * (1 - k26);
        macdSeries.push(e12 - e26);
      }
      if (macdSeries.length >= 9) {
        const k9 = 2 / 10;
        let sig = macdSeries.slice(0, 9).reduce((a, b) => a + b, 0) / 9;
        for (let i = 9; i < macdSeries.length; i++) {
          sig = macdSeries[i] * k9 + sig * (1 - k9);
        }
        macdSignal = sig;
        macdHistogram = macd - sig;
      }
    }
  }

  const bb = calcBollingerBands(closes, 20);
  const atr14 = calcATR(candles, 14);
  const volumeSma20 = calcSMA(volumes, 20);
  const rsi14 = calcRSI(closes, 14);
  const { support, resistance } = detectSupportResistance(
    candles,
    currentPrice
  );

  // Tendance: SMA20 vs SMA50 + pente
  let trend: "haussier" | "baissier" | "lateral" = "lateral";
  if (sma20 !== null && sma50 !== null) {
    if (sma20 > sma50 * 1.01) trend = "haussier";
    else if (sma20 < sma50 * 0.99) trend = "baissier";
  } else if (closes.length >= 10) {
    const recent = closes.slice(-5).reduce((a, b) => a + b, 0) / 5;
    const older = closes.slice(-10, -5).reduce((a, b) => a + b, 0) / 5;
    if (recent > older * 1.01) trend = "haussier";
    else if (recent < older * 0.99) trend = "baissier";
  }

  const priceVsSma20 =
    sma20 !== null ? ((currentPrice - sma20) / sma20) * 100 : null;
  const priceVsSma50 =
    sma50 !== null ? ((currentPrice - sma50) / sma50) * 100 : null;

  return {
    rsi14: rsi14 !== null ? parseFloat(rsi14.toFixed(2)) : null,
    sma20: sma20 !== null ? parseFloat(sma20.toFixed(6)) : null,
    sma50: sma50 !== null ? parseFloat(sma50.toFixed(6)) : null,
    ema12: ema12 !== null ? parseFloat(ema12.toFixed(6)) : null,
    ema26: ema26 !== null ? parseFloat(ema26.toFixed(6)) : null,
    macd: macd !== null ? parseFloat(macd.toFixed(6)) : null,
    macdSignal: macdSignal !== null ? parseFloat(macdSignal.toFixed(6)) : null,
    macdHistogram:
      macdHistogram !== null ? parseFloat(macdHistogram.toFixed(6)) : null,
    bollingerUpper: bb ? parseFloat(bb.upper.toFixed(6)) : null,
    bollingerMiddle: bb ? parseFloat(bb.middle.toFixed(6)) : null,
    bollingerLower: bb ? parseFloat(bb.lower.toFixed(6)) : null,
    bollingerWidth: bb ? parseFloat(bb.width.toFixed(2)) : null,
    atr14: atr14 !== null ? parseFloat(atr14.toFixed(6)) : null,
    volumeSma20: volumeSma20 !== null ? parseFloat(volumeSma20.toFixed(0)) : null,
    trend,
    priceVsSma20: priceVsSma20 !== null ? parseFloat(priceVsSma20.toFixed(2)) : null,
    priceVsSma50: priceVsSma50 !== null ? parseFloat(priceVsSma50.toFixed(2)) : null,
    support: support !== null ? parseFloat(support.toFixed(6)) : null,
    resistance: resistance !== null ? parseFloat(resistance.toFixed(6)) : null,
    candleCount: candles.length,
  };
}

export function formatIndicatorsForPrompt(ind: TechnicalIndicators): string {
  const lines: string[] = [];

  lines.push(`- Bougies disponibles: ${ind.candleCount}`);
  lines.push(`- Tendance generale: ${ind.trend}`);

  if (ind.rsi14 !== null) {
    const rsiInterpretation =
      ind.rsi14 > 70
        ? "SURACHETÉ — risque de retournement"
        : ind.rsi14 < 30
          ? "SURVENDU — opportunite potentielle"
          : ind.rsi14 > 60
            ? "zone haussiere"
            : ind.rsi14 < 40
              ? "zone baissiere"
              : "zone neutre";
    lines.push(`- RSI(14): ${ind.rsi14} — ${rsiInterpretation}`);
  }

  if (ind.sma20 !== null)
    lines.push(
      `- SMA 20: ${ind.sma20}${ind.priceVsSma20 !== null ? ` (prix ${ind.priceVsSma20 >= 0 ? "+" : ""}${ind.priceVsSma20}% vs SMA20)` : ""}`
    );
  if (ind.sma50 !== null)
    lines.push(
      `- SMA 50: ${ind.sma50}${ind.priceVsSma50 !== null ? ` (prix ${ind.priceVsSma50 >= 0 ? "+" : ""}${ind.priceVsSma50}% vs SMA50)` : ""}`
    );

  if (ind.ema12 !== null && ind.ema26 !== null) {
    const crossSignal =
      ind.ema12 > ind.ema26
        ? "croisement haussier (EMA12 > EMA26)"
        : "croisement baissier (EMA12 < EMA26)";
    lines.push(`- EMA 12: ${ind.ema12} | EMA 26: ${ind.ema26} — ${crossSignal}`);
  }

  if (ind.macd !== null) {
    const macdSignalText =
      ind.macdHistogram !== null
        ? ind.macdHistogram > 0
          ? "histogramme positif — momentum haussier"
          : "histogramme negatif — momentum baissier"
        : "";
    lines.push(
      `- MACD: ${ind.macd}${ind.macdSignal !== null ? ` | Signal: ${ind.macdSignal}` : ""}${ind.macdHistogram !== null ? ` | Histogramme: ${ind.macdHistogram}` : ""}${macdSignalText ? ` — ${macdSignalText}` : ""}`
    );
  }

  if (ind.bollingerUpper !== null && ind.bollingerLower !== null) {
    lines.push(
      `- Bollinger Bands: Sup ${ind.bollingerUpper} | Mid ${ind.bollingerMiddle} | Inf ${ind.bollingerLower} | Largeur: ${ind.bollingerWidth}%`
    );
  }

  if (ind.atr14 !== null)
    lines.push(`- ATR(14): ${ind.atr14} (volatilite moyenne par bougie)`);
  if (ind.support !== null)
    lines.push(`- Support identifie: ${ind.support}`);
  if (ind.resistance !== null)
    lines.push(`- Resistance identifiee: ${ind.resistance}`);

  return lines.join("\n");
}

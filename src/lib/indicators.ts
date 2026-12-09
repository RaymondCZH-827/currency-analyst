// Trend indicators computed from daily reference rates (pure functions).
// RSI(14) Wilder, MACD(12,26,9), SMA(20/50), Bollinger(20,2), plus a
// transparent rule-based composite signal. Educational simplification —
// not financial advice.

export interface Indicators {
  rsi: number;
  macd: number;
  macdSignal: number;
  macdHist: number;
  sma20: number;
  sma50: number;
  bbUpper: number;
  bbLower: number;
  bbPct: number; // 0 at lower band, 1 at upper band
  support30: number;
  resistance30: number;
}

export type SignalDir = 'BUY' | 'SELL' | 'HOLD';

export interface Signal {
  dir: SignalDir;
  confidence: number; // %
  rationale: string[];
  score: number;
}

const sma = (v: number[], n: number) =>
  v.slice(-n).reduce((a, b) => a + b, 0) / n;

function emaSeries(v: number[], n: number): number[] {
  const k = 2 / (n + 1);
  const out: number[] = [];
  let prev = v[0];
  for (const x of v) {
    prev = x * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

function rsiWilder(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gains += d; else losses -= d;
  }
  let avgG = gains / period;
  let avgL = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + Math.max(d, 0)) / period;
    avgL = (avgL * (period - 1) + Math.max(-d, 0)) / period;
  }
  if (avgL === 0) return 100;
  const rs = avgG / avgL;
  return 100 - 100 / (1 + rs);
}

export function computeIndicators(closes: number[]): Indicators {
  const last = closes[closes.length - 1];
  const ema12 = emaSeries(closes, 12);
  const ema26 = emaSeries(closes, 26);
  const macdLine = ema12.map((v, i) => v - ema26[i]);
  const signalLine = emaSeries(macdLine, 9);
  const macd = macdLine[macdLine.length - 1];
  const macdSignal = signalLine[signalLine.length - 1];

  const window20 = closes.slice(-20);
  const mean20 = sma(closes, 20);
  const sd20 = Math.sqrt(
    window20.reduce((a, x) => a + (x - mean20) ** 2, 0) / window20.length,
  );
  const bbUpper = mean20 + 2 * sd20;
  const bbLower = mean20 - 2 * sd20;
  const last30 = closes.slice(-30);

  return {
    rsi: rsiWilder(closes),
    macd,
    macdSignal,
    macdHist: macd - macdSignal,
    sma20: mean20,
    sma50: sma(closes, 50),
    bbUpper,
    bbLower,
    bbPct: bbUpper - bbLower > 0 ? (last - bbLower) / (bbUpper - bbLower) : 0.5,
    support30: Math.min(...last30),
    resistance30: Math.max(...last30),
  };
}

export function signalFromIndicators(ind: Indicators, spot: number, code: string): Signal {
  let score = 0;
  const why: string[] = [];

  if (ind.rsi > 55) { score += 1; why.push(`RSI ${ind.rsi.toFixed(1)} shows momentum building`); }
  else if (ind.rsi < 45) { score -= 1; why.push(`RSI ${ind.rsi.toFixed(1)} shows momentum fading`); }
  else why.push(`RSI ${ind.rsi.toFixed(1)} is neutral`);

  if (ind.macdHist > 0) { score += 1; why.push('MACD histogram positive — short-term trend up'); }
  else { score -= 1; why.push('MACD histogram negative — short-term trend down'); }

  if (spot > ind.sma50) { score += 1; why.push('Price above the 50-day average'); }
  else { score -= 1; why.push('Price below the 50-day average'); }

  if (ind.bbPct > 0.85) { score -= 0.5; why.push('Near the upper Bollinger band — overstretched'); }
  else if (ind.bbPct < 0.15) { score += 0.5; why.push('Near the lower Bollinger band — washed out'); }
  else why.push('Trading mid-band on Bollinger');

  const dir: SignalDir = score >= 1.5 ? 'BUY' : score <= -1.5 ? 'SELL' : 'HOLD';
  const confidence = Math.min(78, Math.max(52, Math.round(52 + Math.abs(score) * 9)));
  return {
    dir,
    confidence,
    rationale: [`Composite for ${code} from daily reference rates:`, ...why],
    score,
  };
}

export type Verdict = 'Bullish' | 'Bearish' | 'Neutral' | 'Caution';

export function verdicts(ind: Indicators, spot: number): {
  name: string;
  value: string;
  verdict: Verdict;
}[] {
  const rsiV: Verdict = ind.rsi >= 70 ? 'Caution' : ind.rsi >= 55 ? 'Bullish' : ind.rsi <= 30 ? 'Caution' : ind.rsi <= 45 ? 'Bearish' : 'Neutral';
  return [
    { name: 'RSI (14)', value: ind.rsi.toFixed(1), verdict: rsiV },
    {
      name: 'MACD',
      value: `${ind.macdHist >= 0 ? '+' : '−'}${Math.abs(ind.macdHist).toFixed(4)} ${ind.macdHist >= 0 ? 'rising' : 'falling'}`,
      verdict: ind.macdHist > 0 ? 'Bullish' : 'Bearish',
    },
    {
      name: '50-day average',
      value: spot > ind.sma50 ? 'Price above' : 'Price below',
      verdict: spot > ind.sma50 ? 'Bullish' : 'Bearish',
    },
    {
      name: 'Bollinger Bands',
      value: ind.bbPct > 0.75 ? 'Upper band' : ind.bbPct < 0.25 ? 'Lower band' : 'Midline',
      verdict: ind.bbPct > 0.85 ? 'Caution' : 'Neutral',
    },
  ];
}

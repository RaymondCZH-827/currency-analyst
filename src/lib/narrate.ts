// Deterministic template narration of the signal (pure, client-safe).
// Used when no AI provider is configured; labelled as auto-generated in UI.

import type { Indicators, Signal } from './indicators';
import { fmt } from './pairs';

export interface NarrationInput {
  code: string;
  spot: number;
  chg24: number;
  ind: Indicators;
  signal: Signal;
  diffPct: number | null;
  foreignBank: string;
}

export function buildTemplateNarration(a: NarrationInput): string {
  const { ind, signal } = a;
  const parts: string[] = [];

  parts.push(
    `${a.code} is quoted at ${fmt(a.spot)} (${a.chg24 >= 0 ? '+' : '−'}${Math.abs(a.chg24).toFixed(2)}% on the latest daily publication), and the composite read is ${signal.dir} with ${signal.confidence}% confidence.`,
  );

  parts.push(
    ind.rsi >= 70
      ? `Momentum is stretched: RSI at ${ind.rsi.toFixed(1)} is in overbought territory, so chasing strength carries reversal risk.`
      : ind.rsi >= 55
        ? `Momentum is building: RSI at ${ind.rsi.toFixed(1)} sits above the midpoint without being overheated.`
        : ind.rsi <= 30
          ? `Momentum is washed out: RSI at ${ind.rsi.toFixed(1)} is in oversold territory, which can precede bounces.`
          : ind.rsi <= 45
            ? `Momentum is soft: RSI at ${ind.rsi.toFixed(1)} sits below the midpoint.`
            : `Momentum is neutral: RSI at ${ind.rsi.toFixed(1)} is near the midpoint with no clear edge.`,
  );

  parts.push(
    ind.macdHist >= 0
      ? 'The MACD histogram is positive, so short-term trend momentum agrees with higher prices.'
      : 'The MACD histogram is negative, so short-term trend momentum agrees with lower prices.',
  );

  const vsSma = ((a.spot / ind.sma50 - 1) * 100).toFixed(2);
  parts.push(
    a.spot > ind.sma50
      ? `Price holds ${vsSma}% above its 50-day average, keeping the medium-term trend intact while that average holds as support.`
      : `Price sits ${vsSma}% below its 50-day average, so rallies face trend resistance until it is reclaimed.`,
  );

  if (ind.bbPct > 0.85) {
    parts.push('Price is pressing the upper Bollinger band — by historical daily volatility, this is an extended position.');
  } else if (ind.bbPct < 0.15) {
    parts.push('Price is pressing the lower Bollinger band — by historical daily volatility, this is an extended position.');
  } else {
    parts.push('Price is trading mid-band on Bollinger values, neither extended nor washed out.');
  }

  const resDist = ((ind.resistance30 / a.spot - 1) * 100).toFixed(2);
  parts.push(
    `Near-term reference levels from the last 30 daily rates are support at ${fmt(ind.support30)} and resistance at ${fmt(ind.resistance30)} (${resDist}% above spot).`,
  );

  if (a.diffPct != null) {
    parts.push(
      `The ${a.foreignBank} policy rate sits ${a.diffPct >= 0 ? '+' : '−'}${Math.abs(a.diffPct).toFixed(2)}% relative to BNM's 3.00% OPR, a differential that supports the higher-yielding side over time but rarely drives single sessions.`,
    );
  } else {
    parts.push(
      `The ${a.foreignBank} operates through its exchange-rate framework rather than a single policy rate, so the differential view does not apply directly.`,
    );
  }

  return parts.join(' ');
}

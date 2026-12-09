// Real intraday series via Yahoo Finance's public chart endpoint
// (server-only, no key). Unofficial endpoint — may rate-limit or change;
// callers fall back to the illustrative seeded path per timeframe when a
// fetch fails. Quotes are multiplied by 100 for JPYMYR/THBMYR to match
// the per-100 quoting convention used for JPYMYR/THBMYR.

import { cacheLife, cacheTag } from 'next/cache';
import { pairByCode } from './pairs';
import type { Candle } from './series';

const TF_MAP: Record<string, [string, string]> = {
  '1D': ['1d', '5m'],
  '1W': ['5d', '15m'],
  '1M': ['1mo', '1h'],
  '3M': ['3mo', '1d'],
  '6M': ['6mo', '1d'],
  '1Y': ['1y', '1d'],
  'ALL': ['5y', '1wk'],
};

async function fetchYahoo(
  symbol: string,
  range: string,
  interval: string,
  mult: number,
): Promise<Candle[]> {
  'use cache';
  cacheTag(`intraday-${symbol}-${range}`);
  cacheLife({ stale: 60, revalidate: 300, expire: 1800 });
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&includePrePost=false`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 CurrencyAnalyst/0.1' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  const ts: number[] = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0] ?? {};
  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if ([o, h, l, c].every((v) => typeof v === 'number' && Number.isFinite(v))) {
      candles.push({ t: ts[i], o: o * mult, h: h * mult, l: l * mult, c: c * mult });
    }
  }
  // Cap point count for chart rendering (stride-sample evenly).
  if (candles.length > 500) {
    const step = Math.ceil(candles.length / 500);
    return candles.filter((_, i) => i % step === 0 || i === candles.length - 1);
  }
  return candles;
}

export async function getIntradaySeries(
  code: string,
): Promise<Partial<Record<string, Candle[]>>> {
  const def = pairByCode(code);
  if (!def) return {};
  const symbol = `${def.code}=X`;
  const mult = def.per100 ? 100 : 1;
  const settled = await Promise.all(
    Object.entries(TF_MAP).map(async ([tf, [range, interval]]) => {
      try {
        const series = await fetchYahoo(symbol, range, interval, mult);
        return [tf, series.length > 1 ? series : []] as [string, Candle[]];
      } catch {
        return [tf, []] as [string, Candle[]];
      }
    }),
  );
  const out: Partial<Record<string, Candle[]>> = {};
  for (const [tf, series] of settled) {
    if (series.length > 1) out[tf] = series;
  }
  return out;
}

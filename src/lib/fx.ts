// Live FX overlay (server-only).
//
// Source priority (first complete table wins):
//   1. Yahoo Finance chart endpoint last print per pair (unofficial, no key;
//      tick-level mid-market prints — the closest legitimate proxy to the
//      numbers shown on Google Finance, which itself has no public API and
//      whose terms prohibit scraping its pages).
//   2. ExchangeRate-API (keyless open endpoint, or the keyed v6 endpoint
//      when FX_API_KEY is set) — refreshed ~daily on the free tier.
//   3. Frankfurter (ECB reference rates).
// When every live source fails, callers keep the BNM daily rates untouched.
//
// BNM (src/lib/bnm.ts) remains the source of truth for daily history and
// the 24h/7d changes; this module only replaces the *spot* (mid-rate) and
// re-derives bid/ask around it with each pair's configured half-spread.
//
// NOTE: this file must only be imported from server components / route
// handlers — never from client components. API keys live in server env
// vars only (FX_API_KEY); .env* is gitignored.

import { cacheLife, cacheTag } from 'next/cache';
import { PAIRS, type PairDef, type Rate } from './pairs';

const ER_OPEN_URL = 'https://open.er-api.com/v6/latest/USD';
const FRANKFURTER_URL =
  'https://api.frankfurter.dev/v1/latest?base=USD&symbols=MYR,SGD,EUR,GBP,AUD,NZD,CNY,JPY,THB';

export interface LiveSpot {
  /** Per-unit mid-rate: MYR per 1 foreign unit, keyed by pair code. */
  byCode: Record<string, number>;
  source: string;
  /** Provider timestamp label (e.g. ER-API `time_last_update_utc`). */
  asOf: string;
}

const isPos = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Convert a USD-based rates table into per-unit MYR quotes for our pairs. */
function usdTableToQuotes(rates: Record<string, unknown>): Record<string, number> {
  const myr = rates.MYR;
  if (!isPos(myr)) return {};
  const out: Record<string, number> = {};
  for (const def of PAIRS) {
    const foreign = def.code.slice(0, 3);
    const perUsd = rates[foreign];
    // USD is the table base, so USDMYR is MYR itself.
    if (foreign === 'USD') {
      out[def.code] = myr;
    } else if (isPos(perUsd)) {
      out[def.code] = myr / perUsd;
    }
  }
  return out;
}

async function fetchJson(url: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'CurrencyAnalyst/0.1 (live FX overlay)' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`FX HTTP ${res.status} (${url})`);
  return (await res.json()) as Record<string, unknown>;
}

async function fetchExchangeRateApi(): Promise<LiveSpot> {
  'use cache';
  cacheTag('fx-live');
  // Provider refreshes ~daily on the free tier; this is a fallback overlay,
  // so a 1h server cache keeps upstream load negligible while staying fresh.
  cacheLife('hours');
  const key = process.env.FX_API_KEY;
  const url = key
    ? `https://v6.exchangerate-api.com/v6/${key}/latest/USD`
    : ER_OPEN_URL;
  const json = await fetchJson(url);
  if (!json || json.result !== 'success') {
    throw new Error('ExchangeRate-API did not return success');
  }
  const rates = (json.rates ?? {}) as Record<string, unknown>;
  const byCode = usdTableToQuotes(rates);
  if (Object.keys(byCode).length !== PAIRS.length) {
    throw new Error('ExchangeRate-API table incomplete');
  }
  return {
    byCode,
    source: key
      ? 'ExchangeRate-API (keyed) live mid-rate'
      : 'ExchangeRate-API open endpoint live mid-rate',
    asOf:
      typeof json.time_last_update_utc === 'string'
        ? json.time_last_update_utc
        : new Date().toISOString(),
  };
}

interface YahooChartResult {
  timestamp?: number[];
  indicators?: { quote?: { close?: (number | null)[] }[] };
  meta?: { regularMarketPrice?: number };
}

async function fetchYahooQuote(code: string): Promise<number | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(`${code}=X`)}?range=5d&interval=1d&includePrePost=false`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 CurrencyAnalyst/0.1 (live FX overlay)' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status} (${code})`);
  const json = (await res.json()) as { chart?: { result?: YahooChartResult[] } };
  const result = json?.chart?.result?.[0];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  for (let i = closes.length - 1; i >= 0; i--) {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) return c;
  }
  const meta = result?.meta?.regularMarketPrice;
  return typeof meta === 'number' && Number.isFinite(meta) && meta > 0 ? meta : null;
}

/**
 * Yahoo Finance last prints for all 9 pairs (per-unit MYR quotes).
 * Unofficial endpoint (same one src/lib/intraday.ts uses for charts) —
 * may rate-limit or change; callers fall back to the next source.
 * Pairs whose Yahoo symbol is delisted/renamed simply have no print
 * (e.g. CNYMYR=X / THBMYR=X return errors while the chart-independent
 * neighbours work) — those are left for the next source to fill via
 * per-pair source mixing in getLiveSpot().
 */
async function fetchYahooSpot(): Promise<LiveSpot> {
  'use cache';
  cacheTag('fx-live');
  // Tick-level prints: keep the server cache short so board spots stay
  // close to the live market (and to Google Finance's display).
  cacheLife({ stale: 60, revalidate: 120, expire: 600 });
  const settled = await Promise.allSettled(PAIRS.map((p) => fetchYahooQuote(p.code)));
  const byCode: Record<string, number> = {};
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled' && s.value != null) byCode[PAIRS[i].code] = s.value;
  });
  if (Object.keys(byCode).length === 0) {
    throw new Error('Yahoo spot returned no usable prints');
  }
  return {
    byCode,
    source: 'Yahoo Finance live mid-market',
    asOf: new Date().toISOString(),
  };
}

async function fetchFrankfurter(): Promise<LiveSpot> {
  'use cache';
  cacheTag('fx-live');
  cacheLife('hours');
  const json = await fetchJson(FRANKFURTER_URL);
  const rates = (json?.rates ?? {}) as Record<string, unknown>;
  const byCode = usdTableToQuotes(rates);
  if (Object.keys(byCode).length !== PAIRS.length) {
    throw new Error('Frankfurter table incomplete');
  }
  return {
    byCode,
    source: 'Frankfurter (ECB reference) live mid-rate',
    asOf: typeof json?.date === 'string' ? json.date : new Date().toISOString(),
  };
}

/**
 * Live mid-market quotes, or null when every live source is unavailable.
 * Sources are tried in priority order and *mixed per pair*: Yahoo prints
 * win where available; pairs Yahoo doesn't cover (delisted symbols) are
 * filled from the next source that has them. The returned label lists
 * every contributing source so the UI stays honest about provenance.
 */
export async function getLiveSpot(): Promise<LiveSpot | null> {
  const merged: Record<string, number> = {};
  const used: string[] = [];
  const pending = () => PAIRS.filter((p) => !(p.code in merged)).map((p) => p.code);

  const fill = async (
    label: string,
    fn: () => Promise<LiveSpot>,
    warn: string,
  ) => {
    if (pending().length === 0) return;
    try {
      const spot = await fn();
      let filled = 0;
      for (const code of pending()) {
        const v = spot.byCode[code];
        if (isPos(v)) {
          merged[code] = v;
          filled++;
        }
      }
      if (filled > 0) used.push(spot.source);
    } catch (err) {
      console.warn(`[fx] ${warn}:`, err);
    }
  };

  await fill('yahoo', fetchYahooSpot, 'Yahoo spot unavailable');
  await fill('er', fetchExchangeRateApi, 'ExchangeRate-API unavailable');
  await fill('frankfurter', fetchFrankfurter, 'Frankfurter unavailable');

  if (Object.keys(merged).length === 0) {
    console.warn('[fx] all live sources failed, keeping daily rates');
    return null;
  }
  return {
    byCode: merged,
    source: used.join(' + '),
    asOf: new Date().toISOString(),
  };
}

/**
 * Overlay live mids onto daily-reference rates: spot follows the live
 * mid-rate, bid/ask re-derive from the pair's spread, and the daily
 * 24h/7d changes + dates are preserved. Pairs without a live quote (or
 * when no live source responded) pass through unchanged.
 */
export function overlayLiveSpot(rates: Rate[], live: LiveSpot | null): Rate[] {
  if (!live) return rates;
  return rates.map((r) => {
    const livePerUnit = live.byCode[r.code];
    if (!isPos(livePerUnit)) return r;
    const def = PAIRS.find((p) => p.code === r.code) as PairDef | undefined;
    if (!def) return r;
    const mult = def.per100 ? 100 : 1;
    const spot = livePerUnit * mult;
    return {
      ...r,
      spot,
      bid: spot - def.halfSpread,
      ask: spot + def.halfSpread,
    };
  });
}

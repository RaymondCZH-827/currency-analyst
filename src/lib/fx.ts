// Live FX overlay (server-only).
//
// Primary mid-market source is the free, keyless ExchangeRate-API open
// endpoint (https://open.er-api.com/v6/latest/USD — refreshed ~daily by the
// provider, no account needed). If FX_API_KEY is set in the server env, the
// keyed ExchangeRate-API v6 endpoint is used instead (finer-grained plans
// refresh more often). A keyless Frankfurter (ECB reference rates) fetch is
// the fallback when the primary is unreachable or incomplete; when every
// live source fails, callers keep the BNM daily rates untouched.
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

/** Live mid-market quotes, or null when every live source is unavailable. */
export async function getLiveSpot(): Promise<LiveSpot | null> {
  try {
    return await fetchExchangeRateApi();
  } catch (err) {
    console.warn('[fx] ExchangeRate-API unavailable, trying Frankfurter:', err);
  }
  try {
    return await fetchFrankfurter();
  } catch (err) {
    console.warn('[fx] Frankfurter unavailable, keeping daily rates:', err);
    return null;
  }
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

// Server-side BNM rate sync (Phase 1, Option 1).
//
// BNM publishes daily exchange rates at ~13:00 MYT from its public NSDP
// dataset EXR00 (no API token required for the bulk download). This module
// runs only on the server: it fetches the dataset, extracts the latest
// observation for each tracked MYR pair plus the ~7-day-ago value, and
// returns dashboard-ready rates. Results are cached by Next.js fetch
// revalidation (1h) so the 16 MB file is not re-downloaded per request;
// if BNM is unreachable we fall back to the last verified snapshot.
//
// NOTE: this file must only be imported from server components / route
// handlers — never from client components.

import { cacheLife, cacheTag } from 'next/cache';
import { PAIRS, pairByCode, type PairDef, type Rate } from './pairs';
import { seededCandles } from './series';

const BNM_EXR00_URL = 'https://data.bnm.gov.my/file/nsdp/EXR00.csv';
const KEEP = 420; // trailing daily observations retained per indicator (~20 months)

interface Obs { date: string; value: number }

function snapshotRates(): { asOf: string; source: string; rates: Rate[] } {
  return {
    asOf: '2026-12-09',
    source: 'BNM snapshot fallback (9 Dec 2026)',
    rates: PAIRS.map((p) => ({
      code: p.code,
      label: p.label,
      spot: p.snapshot.price,
      bid: p.snapshot.price - p.halfSpread,
      ask: p.snapshot.price + p.halfSpread,
      chg24: p.snapshot.chg24,
      chg7: p.snapshot.chg7,
      date: '2026-12-09',
    })),
  };
}

function toRate(def: PairDef, series: Obs[]): Rate | null {
  if (series.length < 2) return null;
  const mult = def.per100 ? 100 : 1;
  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const target7 = new Date(last.date + 'T00:00:00Z');
  target7.setUTCDate(target7.getUTCDate() - 7);
  let ref7 = series[0];
  for (const o of series) {
    if (new Date(o.date + 'T00:00:00Z') <= target7) ref7 = o;
  }
  const spot = last.value * mult;
  return {
    code: def.code,
    label: def.label,
    spot,
    bid: spot - def.halfSpread,
    ask: spot + def.halfSpread,
    chg24: ((last.value / prev.value) - 1) * 100,
    chg7: ((last.value / ref7.value) - 1) * 100,
    date: last.date,
  };
}

interface RatesPayload {
  asOf: string;
  source: string;
  rates: Rate[];
}

interface InternalPayload extends RatesPayload {
  series: Record<string, Obs[]>; // raw per-unit values by EXR00 indicator
}

// Cached for ~1h (BNM publishes once daily at ~13:00 MYT), so the 16 MB
// dataset is downloaded at most once an hour per server instance.
async function fetchBNMRates(): Promise<InternalPayload> {
  'use cache';
  cacheTag('bnm-rates');
  cacheLife('hours');
  {
    const res = await fetch(BNM_EXR00_URL, {
      headers: { 'User-Agent': 'CurrencyAnalyst/0.1 (BNM EXR00 sync)' },
      // Bound the 16 MB download: without a timeout a slow/hung BNM server
      // stalls the caller until Next.js aborts the `use cache` entry after
      // ~54s (fatal during prerendering). Aborting at 15s instead throws
      // here, where getBNMRates()/getPairHistory() catch it and fall back
      // to the verified snapshot.
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`BNM EXR00 HTTP ${res.status}`);
    const text = await res.text();

    const wanted = new Map(PAIRS.map((p) => [p.indicator, p]));
    const series = new Map<string, Obs[]>();
    for (const line of text.split('\n')) {
      // Columns: ...,INDICATOR(7),MEASURE(8),TIME_PERIOD(9),OBS_VALUE(10),...
      const comma = line.indexOf(',');
      if (comma === -1) continue;
      const parts = line.split(',');
      const ind = parts[7];
      if (!ind || !wanted.has(ind)) continue;
      const date = parts[9];
      const value = parseFloat(parts[10]);
      if (!date || Number.isNaN(value)) continue;
      let arr = series.get(ind);
      if (!arr) { arr = []; series.set(ind, arr); }
      arr.push({ date, value });
      if (arr.length > KEEP) arr.shift();
    }

    const rates: Rate[] = [];
    for (const def of PAIRS) {
      const obs = series.get(def.indicator);
      const r = obs ? toRate(def, obs) : null;
      if (r) rates.push(r);
    }
    if (rates.length !== PAIRS.length) throw new Error('BNM dataset incomplete');

    rates.sort((a, b) => PAIRS.findIndex((p) => p.code === a.code) - PAIRS.findIndex((p) => p.code === b.code));
    return {
      asOf: rates[0].date,
      source: 'Bank Negara Malaysia · EXR00 daily dataset',
      rates,
      series: Object.fromEntries(series),
    };
  }
}

export async function getBNMRates(): Promise<RatesPayload> {
  try {
    const { asOf, source, rates } = await fetchBNMRates();
    return { asOf, source, rates };
  } catch (err) {
    console.warn('[bnm] live sync failed, using snapshot fallback:', err);
    return snapshotRates();
  }
}

export interface HistoryPoint { date: string; close: number }

function snapshotHistory(def: PairDef): HistoryPoint[] {
  // Last-resort deterministic history ending at the verified snapshot spot.
  const candles = seededCandles(def.seed, def.snapshot.price, 180);
  const dates: string[] = [];
  const d = new Date('2026-12-09T00:00:00Z');
  while (dates.length < 180) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  dates.reverse();
  return candles.map((c, i) => ({ date: dates[i], close: c.c }));
}

/** Daily quoted closes (per-100 applied for JPY/THB) for indicator maths. */
export async function getPairHistory(
  code: string,
): Promise<{ points: HistoryPoint[]; source: string }> {
  const def = pairByCode(code);
  if (!def) return { points: [], source: 'unknown pair' };
  try {
    const { series } = await fetchBNMRates();
    const obs = series[def.indicator] ?? [];
    const mult = def.per100 ? 100 : 1;
    return {
      points: obs.map((o) => ({ date: o.date, close: o.value * mult })),
      source: 'Bank Negara Malaysia · EXR00 daily closes',
    };
  } catch (err) {
    console.warn('[bnm] history sync failed, using snapshot-derived history:', err);
    return { points: snapshotHistory(def), source: 'Snapshot fallback (9 Dec 2026)' };
  }
}

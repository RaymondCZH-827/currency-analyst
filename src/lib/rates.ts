// Unified rates accessor (server-only): BNM daily reference rates with the
// live FX mid-market overlay applied to spots. History/indicators stay on
// the daily series (see bnm.ts / analystData.ts) — this is the board-facing
// payload used by pages and /api/rates.
//
// NOTE: only import from server components / route handlers.

import { getBNMRates } from './bnm';
import { getLiveSpot, overlayLiveSpot } from './fx';

export interface RatesPayload {
  asOf: string;
  source: string;
  rates: import('./pairs').Rate[];
  /** True when spots include the live overlay (vs daily-only). */
  live: boolean;
  /** Timestamp/grid label of the live overlay, when applied. */
  liveAsOf?: string;
  /** Human-readable provenance for the spot overlay, when applied. */
  liveSource?: string;
}

export async function getRates(): Promise<RatesPayload> {
  const daily = await getBNMRates();
  const live = await getLiveSpot();
  if (!live) {
    return { ...daily, live: false };
  }
  return {
    asOf: daily.asOf,
    source: daily.source,
    rates: overlayLiveSpot(daily.rates, live),
    live: true,
    liveAsOf: live.asOf,
    liveSource: live.source,
  };
}

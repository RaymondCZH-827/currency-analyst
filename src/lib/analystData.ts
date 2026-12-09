// Server-side assembler for analyst data: BNM rates + daily history ->
// indicators + composite signal for every tracked pair.
// Server-only (imports the BNM sync module).

import { getBNMRates, getPairHistory } from './bnm';
import { computeIndicators, signalFromIndicators, verdicts } from './indicators';
import type { AnalystPairData } from '@/components/AnalystClient';

export async function getAnalystData(): Promise<AnalystPairData[]> {
  const { rates } = await getBNMRates();
  // History for every pair comes from the same cached BNM payload, so these
  // resolve together instead of one cached lookup per pair in sequence.
  return Promise.all(
    rates.map(async (r) => {
      const { points, source } = await getPairHistory(r.code);
      const closes = points.map((p) => p.close);
      const ind = computeIndicators(closes);
      return {
        code: r.code,
        label: r.label,
        spot: r.spot,
        bid: r.bid,
        ask: r.ask,
        chg24: r.chg24,
        ind,
        signal: signalFromIndicators(ind, r.spot, r.code),
        rows: verdicts(ind, r.spot),
        source,
        date: r.date,
      };
    }),
  );
}

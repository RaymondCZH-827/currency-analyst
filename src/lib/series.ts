// Deterministic illustrative intraday series generator (client-safe).
//
// BNM publishes one rate per day, so there is no official intraday path to
// chart. For dashboard visualisation we generate a stable, seeded OHLC path
// anchored to end exactly at the official BNM spot. The UI labels this as
// illustrative; a commercial intraday feed can replace it in a later phase.

export interface Candle {
  o: number;
  h: number;
  l: number;
  c: number;
  t?: number; // epoch seconds (real series only)
}

export const TF_POINTS: Record<string, number> = {
  '1D': 48, '1W': 56, '1M': 64, '3M': 72, '6M': 84, '1Y': 96, 'ALL': 120,
};

export function seededCandles(seed: number, spot: number, points: number): Candle[] {
  let s = seed * 997 + 12345;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return (s & 0xffff) / 0xffff;
  };
  const vol = spot * 0.0022;
  const drift = (rand() - 0.48) * vol * 0.6;
  const out: Candle[] = [];
  let prev = spot * (1 - drift * points * 0.08);
  for (let i = 0; i < points; i++) {
    const open = prev;
    let close = open + drift + (rand() - 0.5) * vol * 2;
    close = Math.min(spot * 1.02, Math.max(spot * 0.98, close));
    const high = Math.max(open, close) + rand() * vol * 0.45;
    const low = Math.min(open, close) - rand() * vol * 0.45;
    out.push({ o: open, h: high, l: low, c: close });
    prev = close;
  }
  // Rescale so the final close lands exactly on the official BNM spot.
  const ratio = spot / out[out.length - 1].c;
  return out.map((c) => ({ o: c.o * ratio, h: c.h * ratio, l: c.l * ratio, c: c.c * ratio }));
}

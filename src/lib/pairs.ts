// MYR pair definitions + BNM snapshot fallback.
// Spot fallback values are Bank Negara Malaysia published rates, 9 Dec 2026
// (dataset EXR00, https://data.bnm.gov.my/dashboards/exchange-rates).
// JPY and THB are quoted per 100 units, matching BNM's dashboard convention;
// the underlying EXR00 series stores them per 1 unit.

export interface PairDef {
  code: string;        // e.g. 'USDMYR'
  label: string;       // e.g. 'USD / MYR'
  indicator: string;   // EXR00 indicator
  per100: boolean;     // quote per 100 units (JPY, THB)
  seed: number;        // deterministic series seed
  halfSpread: number;  // indicative bid/ask half-spread around the BNM spot
  snapshot: { price: number; chg24: number; chg7: number };
}

export interface Rate {
  code: string;
  label: string;
  spot: number;
  bid: number;
  ask: number;
  chg24: number; // % vs previous BNM publication
  chg7: number;  // % vs ~7 days ago
  date: string;  // ISO date of the BNM observation
}

export const PAIRS: PairDef[] = [
  { code: 'USDMYR', label: 'USD / MYR',      indicator: 'EXR00_USD', per100: false, seed: 7,  halfSpread: 0.0008, snapshot: { price: 4.1555,  chg24: -0.18, chg7: -0.04 } },
  { code: 'SGDMYR', label: 'SGD / MYR',      indicator: 'EXR00_SGD', per100: false, seed: 13, halfSpread: 0.0007, snapshot: { price: 3.2135,  chg24: -0.12, chg7:  0.03 } },
  { code: 'EURMYR', label: 'EUR / MYR',      indicator: 'EXR00_EUR', per100: false, seed: 23, halfSpread: 0.0012, snapshot: { price: 4.5137,  chg24: -0.21, chg7:  0.04 } },
  { code: 'GBPMYR', label: 'GBP / MYR',      indicator: 'EXR00_GBP', per100: false, seed: 31, halfSpread: 0.0015, snapshot: { price: 5.4094,  chg24:  0.04, chg7: -0.01 } },
  { code: 'AUDMYR', label: 'AUD / MYR',      indicator: 'EXR00_AUD', per100: false, seed: 41, halfSpread: 0.0008, snapshot: { price: 2.7387,  chg24:  0.21, chg7: -0.53 } },
  { code: 'NZDMYR', label: 'NZD / MYR',      indicator: 'EXR00_NZD', per100: false, seed: 83, halfSpread: 0.0008, snapshot: { price: 2.2533,  chg24:  0.14, chg7: -0.16 } },
  { code: 'CNYMYR', label: 'CNY / MYR',      indicator: 'EXR00_CNY', per100: false, seed: 53, halfSpread: 0.0003, snapshot: { price: 0.6226,  chg24: -0.19, chg7: -0.21 } },
  { code: 'JPYMYR', label: 'JPY / MYR (100)', indicator: 'EXR00_JPY', per100: true, seed: 61, halfSpread: 0.0008, snapshot: { price: 2.5831,  chg24: -0.43, chg7: -0.11 } },
  { code: 'THBMYR', label: 'THB / MYR (100)', indicator: 'EXR00_THB', per100: true, seed: 71, halfSpread: 0.0040, snapshot: { price: 12.2690, chg24: -0.09, chg7:  0.35 } },
];

export const pairByCode = (code: string) =>
  PAIRS.find((p) => p.code === code.toUpperCase());

// --- Foreign-exchange (money-changer board) helpers ------------------------
// Rates are quoted as MYR per 1 unit of foreign currency (per 100 for JPY/THB,
// the BNM convention). From the board's perspective:
//   bid = "We buy"  foreign currency (you sell foreign, receive MYR at bid)
//   ask = "We sell" foreign currency (you buy foreign, pay MYR at ask)
// The inverse quote answers "how much foreign does RM 1 buy?" at the sell rate.

export const CURRENCY_NAMES: Record<string, string> = {
  MYR: 'Malaysian ringgit',
  USD: 'US dollar',
  SGD: 'Singapore dollar',
  EUR: 'euro',
  GBP: 'pound sterling',
  AUD: 'Australian dollar',
  NZD: 'New Zealand dollar',
  CNY: 'Chinese yuan',
  JPY: 'Japanese yen',
  THB: 'Thai baht',
};

export const currencyName = (cur: string) =>
  CURRENCY_NAMES[cur.toUpperCase()] ?? cur.toUpperCase();

/** Foreign currency code of a pair, e.g. 'SGDMYR' -> 'SGD'. */
export const foreignCodeOf = (code: string) => code.slice(0, 3).toUpperCase();

/** Units of foreign currency in one quoted unit (100 for JPY/THB, else 1). */
export function quoteUnitsFor(code: string): number {
  return pairByCode(code)?.per100 ? 100 : 1;
}

export interface BoardQuotes {
  units: number; // foreign units per quoted unit (100 for JPY/THB)
  /** MYR we pay per quoted unit when buying foreign from you (bid). */
  buyPerQuote: number;
  /** MYR we charge per quoted unit when selling foreign to you (ask). */
  sellPerQuote: number;
  /** Mid-market MYR per quoted unit (spot). */
  midPerQuote: number;
  /** Foreign units received per RM 1 at the sell rate (1 MYR -> foreign). */
  foreignPerRinggit: number;
  /** MYR received per 1 foreign unit at the buy rate. */
  ringgitPerForeignUnit: number;
}

export function boardQuotes(r: Rate): BoardQuotes {
  const units = quoteUnitsFor(r.code);
  return {
    units,
    buyPerQuote: r.bid,
    sellPerQuote: r.ask,
    midPerQuote: r.spot,
    foreignPerRinggit: units / r.ask,
    ringgitPerForeignUnit: r.bid / units,
  };
}

/** Sensible decimal places for a rate value (inverse quotes can be < 1). */
export function rateDp(n: number): number {
  if (!Number.isFinite(n) || n === 0) return 4;
  const a = Math.abs(n);
  if (a >= 100) return 2;
  if (a >= 1) return 4;
  if (a >= 0.01) return 4;
  return 6;
}

export const fmtRate = (n: number) => fmt(n, rateDp(n));

export const fmt = (n: number, dp = 4) =>
  n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export const fmtPct = (n: number) =>
  `${n >= 0 ? '▲ +' : '▼ −'}${Math.abs(n).toFixed(2)}%`;

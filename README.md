# CurrencyAnalyst

MYR exchange-rate board (personal use) — **board & converter + daily
reference-rate charts + trend workspace + live RSS news**.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · TanStack Query ·
Zustand · custom SVG charts (crisp dark theme).

## Rate sync (server-side)
- `src/lib/bnm.ts` (server-only) downloads Bank Negara Malaysia's public
  daily dataset **EXR00** from `https://data.bnm.gov.my/file/nsdp/EXR00.csv`
  and extracts the latest observation + 1d/7d changes for the 9 tracked MYR
  pairs (USDMYR, SGDMYR, EURMYR, GBPMYR, AUDMYR, NZDMYR, CNYMYR, JPYMYR per-100,
  THBMYR per-100).
- The dataset publishes once daily at ~13:00 MYT. Next.js `use cache` (1h)
  caches the file; `/api/rates` serves CDN-cached JSON to the browser.
- If the source is unreachable, the app falls back to the verified 9 Dec 2026
  snapshot in `src/lib/pairs.ts`.
- XE's website (`xe.com/currencycharts/`) prohibits scraping; its rates are
  available only via the licensed XE Currency Data API (key required,
  `XE_API_KEY` server env var). Wire that into a new `src/lib/xe.ts` if adopted.

## Live spot overlay (free-tier FX API)
- `src/lib/fx.ts` (server-only) fetches tick-level mid-market prints from
  Yahoo Finance's chart endpoint (unofficial, no key — the closest
  legitimate proxy to Google Finance's display; Google has no public API
  and its terms prohibit scraping), falling back to the free ExchangeRate-API
  open endpoint (`open.er-api.com/v6/latest/USD`, refreshed ~daily), then
  Frankfurter (ECB reference rates). If `FX_API_KEY` is set in the server
  env, the keyed ExchangeRate-API v6 endpoint is used instead of the open one.
- `src/lib/rates.ts` (`getRates()`) merges the overlay onto the BNM payload:
  **spot** follows the live mid-rate, bid/ask re-derive from each pair's
  spread, and the daily 24h/7d changes/dates are preserved. Pages and
  `/api/rates` use `getRates()`; history/trends stay on the BNM daily series
  (`getPairHistory` in `src/lib/bnm.ts`). When every live source fails, the
  board silently falls back to daily-only rates (`live: false` in the JSON).
- API keys live only in server env vars (`FX_API_KEY`); `.env*` is gitignored.

## Buy / sell board
- Rates are quoted as MYR per 1 foreign unit (per 100 for JPY/THB).
  **We buy** = bid (you sell foreign, receive MYR);
  **We sell** = ask (you buy foreign, pay MYR).
- The inverse column answers "how much foreign per RM 1" at the sell rate.
- Helpers live in `src/lib/pairs.ts`: `boardQuotes`, `foreignCodeOf`,
  `currencyName`, `rateDp`/`fmtRate`.

## Run
```bash
npm install
npm run dev    # http://localhost:3000
npm run build
npm start
```

## Routes
- `/` — ticker tape (buy/sell), KPI cards, exchange-rate board, featured
  chart, trend summary, news preview. (The converter lives on the
  per-currency page only — click Details on a board row.)
- `/currency/[pair]` — per-currency page: converter, intraday chart, daily
  reference-rate history, buy/sell stats.
- `/analyst/[pair]` — trend workspace: RSI/MACD/Bollinger/key levels from
  daily reference rates, rule-based read, policy-rate differential.
- `/simulator` — exchange cost explorer: amount → foreign received → back to
  MYR, showing the round-trip spread cost (optional counter fee).
- `/news` — live central-bank RSS headlines + economic calendar.
- `/api/rates` — synced rates JSON.

## Notes
- Intraday chart paths are illustrative and anchored to end at the latest
  mid-rate (the reference source publishes one rate per day). Real intraday
  ticks would need a licensed feed.

# CurrencyAnalyst

MYR exchange-rate dashboard — **Phase 1 (Foundation & Core Data) + Phase 2
(Analyst, News, P&L Simulator) + Phase 3 (Live RSS News, Real Daily-Close
Charts) + Phase 4 (Signal Narration, Yahoo Intraday)**.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · TanStack Query ·
Zustand · custom SVG charts (crisp dark theme ported from the approved dummy).

## Rate sync (Option 1 — server-side BNM)
- `src/lib/bnm.ts` (server-only) downloads Bank Negara Malaysia's public
  daily dataset **EXR00** from `https://data.bnm.gov.my/file/nsdp/EXR00.csv`
  and extracts the latest observation + 1d/7d changes for the 9 tracked MYR
  pairs (USDMYR, SGDMYR, EURMYR, GBPMYR, AUDMYR, NZDMYR, CNYMYR, JPYMYR per-100,
  THBMYR per-100).
- BNM publishes once daily at ~13:00 MYT. Next.js fetch revalidation (1h)
  caches the file; `/api/rates` serves CDN-cached JSON to the browser.
- If BNM is unreachable, the app falls back to the verified 9 Dec 2026
  snapshot in `src/lib/pairs.ts`.
- The BNM Open API v2 converter needs a token (401 without one). If we adopt
  it later, the token goes in a server env var (`BNM_API_TOKEN`) — never in
  client code. No token is needed for the EXR00 sync used here.
- Intraday chart paths are illustrative and anchored to end at the official
  BNM spot (BNM publishes one rate per day). Real intraday ticks would need a
  commercial feed (e.g. Twelve Data) — a later-phase decision.

## Run
```bash
npm install
npm run dev    # http://localhost:3000
npm run build
npm start
```

## Routes
- `/` — ticker tape, KPI cards (USDMYR spot, BNM OPR 3.00%, next-publication
  countdown), featured pair chart, MYR pairs table, analyst summary, news preview.
- `/currency/[pair]` — per-pair chart page.
- `/analyst/[pair]` — indicators, signal, levels, rate differential.
- `/simulator` — P&L simulation at the BNM spot.
- `/news` — live central-bank RSS headlines + economic calendar.
- `/api/rates` — synced BNM rates JSON.

## Phase 2 (implemented)
- **Analyst workspace** (`/analyst/[pair]`): RSI(14), MACD(12,26,9), SMA(20/50)
  and Bollinger(20,2) computed from real BNM daily closes
  (`src/lib/indicators.ts`, history via `getPairHistory` in `src/lib/bnm.ts`),
  a transparent rule-based BUY/SELL/HOLD signal with rationale, 30-day
  support/resistance, and the foreign-vs-BNM policy-rate differential.
- **News** (`/news`): filterable headlines + recurring-release economic
  calendar (`src/lib/news.ts`). Headlines are curated samples until a news
  provider is wired in — keys belong in server env vars only.
- **P&L simulator** (`/simulator`): ringgit amount × pair × direction with
  target/stop sliders, reward:risk and a scenario table, anchored to the
  latest BNM spot.

## Phase 3 (implemented)
- **Live news** (`/news`): official central-bank RSS — Federal Reserve, ECB,
  Bank of England, Bank of Japan (`src/lib/newsLive.ts`, server-side, ~15 min
  cache, no API key). Impact/category classified by keyword heuristics;
  sentiment intentionally not fabricated. Falls back to curated samples if
  feeds are unreachable.
- **Real daily-close chart** on each pair page: up to ~20 months of official
  BNM closes with range switching and hover values.

## Phase 4 (implemented)
- **Signal narration**: auto-generated summary paragraph on the analyst page.
  If `ANTHROPIC_API_KEY` is set in the server environment, Claude
  (Haiku 4.5) narrates from the indicator payload (`src/lib/narrateServer.ts`,
  cached hourly); otherwise a labelled deterministic template is used.
  The key must only ever live in server env vars.
- **Real intraday chart path** on pair pages via Yahoo Finance's public chart
  endpoint (`src/lib/intraday.ts`, ~5 min cache), labelled in the UI, with
  automatic fallback to the illustrative anchored path per timeframe. BNM
  official spots and daily closes remain the source of truth.

## Later (needs provider credentials from you)
A licensed intraday feed (Twelve Data etc.) replacing the unofficial Yahoo
endpoint.
# currency-analyst

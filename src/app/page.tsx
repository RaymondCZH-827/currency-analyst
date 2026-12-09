import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getBNMRates } from '@/lib/bnm';
import { getAnalystData } from '@/lib/analystData';
import { NEWS_ITEMS } from '@/lib/news';
import { fmt, fmtPct } from '@/lib/pairs';
import FeaturedChart from '@/components/FeaturedChart';
import PairsTable from '@/components/PairsTable';
import Ticker from '@/components/Ticker';
import NextPublication from '@/components/NextPublication';

// Rendered at request time behind <Suspense>: `connection()` is runtime
// data, so it stops prerendering at this boundary and the BNM `use cache`
// fetch below runs on request (cached ~1h) instead of during `next build`,
// where a slow 16 MB download used to fail the build after ~54s.
export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1240px] px-4 py-16 text-center text-faint sm:px-6">
          Loading latest BNM rates…
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const data = await getBNMRates();
  const analyst = await getAnalystData();
  const usd = data.rates[0];
  const usdUp = usd.chg24 >= 0;

  const card =
    'rounded-2xl border border-line bg-surface px-5 py-4';
  const cardLabel =
    'text-[11px] font-bold uppercase tracking-[0.08em] text-faint';
  const cardValue = 'mt-1 font-mono text-[26px] font-bold tabular-nums text-ink';

  return (
    <div>
      <Ticker rates={data.rates} />

      <main className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {/* KPI row */}
        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className={card}>
            <div className={cardLabel}>{usd.label} · Spot</div>
            <div className={cardValue}>{fmt(usd.spot)}</div>
            <div
              className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums"
              style={{ color: usdUp ? 'var(--up)' : 'var(--down)' }}
            >
              {fmtPct(usd.chg24)} <span className="font-normal text-faint">vs prev. publication</span>
            </div>
            <div className="mt-1 font-mono text-[12px] tabular-nums text-faint">
              Bid {fmt(usd.bid)} · Ask {fmt(usd.ask)}
            </div>
          </div>

          <div className={card}>
            <div className={cardLabel}>BNM Overnight Policy Rate (OPR)</div>
            <div className={cardValue}>3.00%</div>
            <div className="mt-0.5 text-[13px] text-muted">
              <span className="text-faint">●</span> Unchanged · Bank Negara Malaysia
            </div>
            <div className="mt-1 text-[12px] text-faint">
              Next MPC decision sets the ringgit anchor
            </div>
          </div>

          <div className="rounded-2xl bg-highlightbg px-5 py-4 text-highlightink">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-highlightmuted">
              Next BNM Publication
            </div>
            <div className="mt-1 font-mono text-[26px] font-bold tabular-nums">
              <Suspense fallback="—">
                <NextPublication />
              </Suspense>
            </div>
            <div className="mt-0.5 text-[13px] font-medium">
              Daily rates publish ~13:00 MYT
            </div>
            <div className="mt-1 text-[12px] text-highlightmuted">
              Synced server-side from BNM EXR00 · {data.asOf}
            </div>
          </div>

          <div className={card}>
            <div className={cardLabel}>Session</div>
            <div className="mt-1 font-sans text-[22px] font-bold leading-tight text-ink">
              Kuala Lumpur
            </div>
            <div className="mt-0.5 text-[13px] text-muted">Asian session · MYT (UTC+8)</div>
            <div className="mt-1 text-[12px] text-faint">
              BNM business hours 09:00–17:00 MYT
            </div>
          </div>
        </section>

        {/* Featured chart */}
        <section id="markets" className="mt-10 scroll-mt-20">
          <h2 className="text-[24px] font-extrabold tracking-tight text-ink">
            MYR Cross Pairs
          </h2>
          <p className="mb-5 mt-1 max-w-[640px] text-[14px] text-muted">
            Ringgit pairs against regional and major currencies. Pick a pair to load
            its chart — the series ends at the official Bank Negara Malaysia spot.
          </p>
          <div
            id="featured"
            className="scroll-mt-20 rounded-2xl border border-line bg-surface px-4 py-5 sm:px-6"
          >
            <Suspense fallback={<div className="py-16 text-center text-faint">Loading chart…</div>}>
              <FeaturedChart rates={data.rates} />
            </Suspense>
          </div>
        </section>

        {/* Summary table */}
        <section className="mt-10">
          <h3 className="mb-4 text-[18px] font-bold tracking-tight text-ink">
            All MYR pairs
          </h3>
          <Suspense fallback={<div className="rounded-2xl border border-line bg-surface px-6 py-10 text-faint">Loading pairs…</div>}>
            <PairsTable initial={data} />
          </Suspense>
        </section>

        {/* Analyst summary — computed from BNM daily closes */}
        <section id="analyst" className="mt-14 scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[24px] font-extrabold tracking-tight text-ink">Analyst</h2>
              <p className="mt-1 max-w-[560px] text-[14px] text-muted">
                RSI, MACD, trend and a rule-based signal per pair — computed from
                official BNM daily closes.
              </p>
            </div>
            <Link href="/analyst/USDMYR" className="rounded-full border border-line px-4 py-2 text-[13px] font-semibold text-muted transition hover:border-linestrong hover:text-ink">
              Open analyst workspace
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {analyst.map((a) => {
              const dir = a.signal.dir;
              const col = dir === 'BUY' ? 'var(--up)' : dir === 'SELL' ? 'var(--down)' : 'var(--muted)';
              const sym = dir === 'BUY' ? '▲' : dir === 'SELL' ? '▼' : '●';
              return (
                <Link
                  key={a.code}
                  href={`/analyst/${a.code}`}
                  className="rounded-2xl border border-line bg-surface px-4 py-3.5 transition hover:border-linestrong"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-[14px] font-bold text-ink">{a.code}</span>
                    <span className="font-mono text-[13px] font-semibold tabular-nums" style={{ color: col }}>
                      {sym} {dir} {a.signal.confidence}%
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between font-mono text-[12px] tabular-nums text-faint">
                    <span>{fmt(a.spot)}</span>
                    <span>RSI {a.ind.rsi.toFixed(1)}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* News preview */}
        <section id="news" className="mt-14 scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-[24px] font-extrabold tracking-tight text-ink">News</h2>
            <Link href="/news" className="rounded-full border border-line px-4 py-2 text-[13px] font-semibold text-muted transition hover:border-linestrong hover:text-ink">
              All news &amp; calendar
            </Link>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {NEWS_ITEMS.slice(0, 3).map((n, i) => (
              <Link key={i} href="/news" className="rounded-2xl border border-line bg-surface px-5 py-4 transition hover:border-linestrong">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-faint">
                  {n.time} · {n.impact} impact
                </div>
                <h3 className="mt-1 text-[15px] font-bold leading-snug text-ink">{n.title}</h3>
                <div
                  className="mt-2 text-[12px] font-semibold"
                  style={{ color: n.sentClass === 'up' ? 'var(--up)' : n.sentClass === 'down' ? 'var(--down)' : 'var(--muted)' }}
                >
                  {n.sent}
                </div>
              </Link>
            ))}
          </div>
        </section>

        <footer className="mt-16 border-t border-line pb-10 pt-6">
          <p className="max-w-[760px] text-[12px] leading-relaxed text-faint">
            Spot rates: {data.source}, as of {data.asOf} (auto-synced server-side,
            refreshed after each ~13:00 MYT publication). JPY and THB are quoted per
            100 units, following BNM convention. Intraday chart paths, bid/ask spreads
            and high/low colours are illustrative — BNM publishes one rate per day.
            Not financial advice.
          </p>
        </footer>
      </main>
    </div>
  );
}

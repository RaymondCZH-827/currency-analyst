import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getBNMRates, getPairHistory } from '@/lib/bnm';
import { getIntradaySeries } from '@/lib/intraday';
import { PAIRS, fmt, fmtPct, pairByCode } from '@/lib/pairs';
import PairChart from '@/components/PairChart';
import DailyCloseChart from '@/components/DailyCloseChart';

// No generateStaticParams on purpose (see analyst/[pair]/page.tsx): it made
// the build prerender every pair, executing the BNM + Yahoo `use cache`
// fetches at build time. Awaiting `params` inside <Suspense> gates those
// fetches behind the request instead; the build ships only the shell.

export default function PairPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
          <div className="py-16 text-center text-faint">Loading pair…</div>
        </main>
      }
    >
      <PairContent params={params} />
    </Suspense>
  );
}

async function PairContent({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  const { pair } = await params;
  const def = pairByCode(pair);
  if (!def) notFound();

  const [data, hist, intraday] = await Promise.all([
    getBNMRates(),
    getPairHistory(def.code),
    getIntradaySeries(def.code),
  ]);
  const rate = data.rates.find((r) => r.code === def.code);
  if (!rate) notFound();

  const up = rate.chg24 >= 0;
  const stats: [string, string][] = [
    ['Bid', fmt(rate.bid)],
    ['Ask', fmt(rate.ask)],
    ['Spread', fmt(rate.ask - rate.bid)],
    ['24h change', fmtPct(rate.chg24)],
    ['7d change', fmtPct(rate.chg7)],
    ['BNM date', rate.date],
  ];

  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <Link
        href="/#markets"
        className="text-[13px] font-semibold text-muted transition hover:text-ink"
      >
        ← All MYR pairs
      </Link>

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">
            {rate.label} · Spot
          </div>
          <h1 className="font-mono text-[40px] font-bold leading-tight tabular-nums text-ink">
            {fmt(rate.spot)}
          </h1>
        </div>
        <div
          className="pb-2 font-mono text-[16px] font-semibold tabular-nums"
          style={{ color: up ? 'var(--up)' : 'var(--down)' }}
        >
          {fmtPct(rate.chg24)}
          <span className="text-faint"> (24h)</span>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface px-4 py-5 sm:px-6">
        <PairChart seed={def.seed} spot={rate.spot} realSeries={intraday} />
      </div>

      <section className="mt-8">
        <h2 className="text-[18px] font-bold tracking-tight text-ink">BNM daily closes</h2>
        <p className="mb-4 mt-1 text-[13px] text-muted">
          Official published rates ({hist.source}) — the same series behind the
          analyst indicators.
        </p>
        <div className="rounded-2xl border border-line bg-surface px-4 py-5 sm:px-6">
          <DailyCloseChart points={hist.points} />
        </div>
      </section>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
              {k}
            </div>
            <div className="mt-1 font-mono text-[16px] font-semibold tabular-nums text-ink">
              {v}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-1.5">
        {PAIRS.map((p) => (
          <Link
            key={p.code}
            href={`/currency/${p.code}`}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
              p.code === def.code
                ? 'border-transparent bg-highlightbg text-highlightink'
                : 'border-line text-muted hover:border-linestrong hover:text-ink'
            }`}
          >
            {p.code}
          </Link>
        ))}
      </div>

      <p className="mt-8 max-w-[760px] text-[12px] leading-relaxed text-faint">
        Spot synced from {data.source} ({rate.date}). The top chart shows Yahoo
        Finance intraday data when available (unofficial endpoint; its timing and
        source differ from BNM, so its last print may differ slightly from the
        official spot above) and falls back to an illustrative path anchored at
        the BNM spot when unavailable. Bank Negara Malaysia itself publishes one
        rate per pair per day (~13:00 MYT) — see the official daily-close chart
        below. Not financial advice.
      </p>
    </main>
  );
}

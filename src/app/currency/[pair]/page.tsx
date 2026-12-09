import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPairHistory } from '@/lib/bnm';
import { getRates } from '@/lib/rates';
import { getIntradaySeries } from '@/lib/intraday';
import {
  PAIRS,
  boardQuotes,
  currencyName,
  foreignCodeOf,
  fmt,
  fmtPct,
  pairByCode,
  rateDp,
} from '@/lib/pairs';
import CurrencyConverter from '@/components/CurrencyConverter';
import PairChart from '@/components/PairChart';
import DailyCloseChart from '@/components/DailyCloseChart';

// No generateStaticParams on purpose (see analyst/[pair]/page.tsx): it made
// the build prerender every pair, executing the daily-rate + Yahoo
// `use cache` fetches at build time. Awaiting `params` inside <Suspense>
// gates those fetches behind the request instead; the build ships only the
// shell.

export default function PairPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
          <div className="py-16 text-center text-faint">Loading currency…</div>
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
    getRates(),
    getPairHistory(def.code),
    getIntradaySeries(def.code),
  ]);
  const rate = data.rates.find((r) => r.code === def.code);
  if (!rate) notFound();

  const foreign = foreignCodeOf(rate.code);
  const q = boardQuotes(rate);
  const up = rate.chg24 >= 0;
  const stats: [string, string][] = [
    ['We buy (MYR)', fmt(q.buyPerQuote, rateDp(q.buyPerQuote))],
    ['We sell (MYR)', fmt(q.sellPerQuote, rateDp(q.sellPerQuote))],
    ['Per RM 1', `${fmt(q.foreignPerRinggit, rateDp(q.foreignPerRinggit))} ${foreign}`],
    ['1 ' + foreign + ' = MYR', fmt(q.ringgitPerForeignUnit, rateDp(q.ringgitPerForeignUnit))],
    ['24h change', fmtPct(rate.chg24)],
    ['7d change', fmtPct(rate.chg7)],
  ];

  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <Link
        href="/#board"
        className="text-[13px] font-semibold text-muted transition hover:text-ink"
      >
        ← Exchange rate board
      </Link>

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">
            {foreign} · {currencyName(foreign)} · Mid-rate (MYR{q.units === 100 ? ` per 100 ${foreign}` : ''})
          </div>
          <h1 className="font-mono text-[40px] font-bold leading-tight tabular-nums text-ink">
            {fmt(rate.spot, rateDp(rate.spot))}
          </h1>
        </div>
        <div
          className="pb-2 font-mono text-[16px] font-semibold tabular-nums"
          style={{ color: up ? 'var(--up)' : 'var(--down)' }}
        >
          {fmtPct(rate.chg24)}
          <span className="text-faint"> (24h)</span>
        </div>
        <div className="pb-2 font-mono text-[13px] tabular-nums text-faint">
          We buy {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} · We sell{' '}
          {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))}
        </div>
      </div>

      <div className="mt-6">
        <CurrencyConverter rates={data.rates} code={def.code} />
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface px-4 py-5 sm:px-6">
        <PairChart seed={def.seed} spot={rate.spot} realSeries={intraday} />
      </div>

      <section className="mt-8">
        <h2 className="text-[18px] font-bold tracking-tight text-ink">Daily reference rates</h2>
        <p className="mb-4 mt-1 text-[13px] text-muted">
          Published daily rates ({hist.source}) — the same series behind the
          trend indicators.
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
            {foreignCodeOf(p.code)}
          </Link>
        ))}
      </div>

      <p className="mt-8 max-w-[760px] text-[12px] leading-relaxed text-faint">
        Reference source: {data.source} ({rate.date}).
        {data.live ? ` Board spot above is the live mid-rate (${data.liveSource}, ${data.liveAsOf}).` : ''} The top chart shows Yahoo
        Finance intraday data when available (unofficial endpoint; its timing
        and source differ from the daily reference rate, so its last print may
        differ slightly from the mid-rate above) and falls back to an
        illustrative path anchored at the mid-rate when unavailable. The
        reference source publishes one rate per currency per day (~13:00 MYT) —
        see the daily-rate chart below. “We buy” / “We sell” apply the board
        spread to the mid-rate. Indicative only, not financial advice.
      </p>
    </main>
  );
}

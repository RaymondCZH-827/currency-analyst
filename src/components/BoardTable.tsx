'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  boardQuotes,
  currencyName,
  foreignCodeOf,
  fmt,
  fmtPct,
  pairByCode,
  rateDp,
  type Rate,
} from '@/lib/pairs';
import { seededCandles } from '@/lib/series';
import { useUiStore } from '@/lib/store';

interface RatesResponse {
  asOf: string;
  source: string;
  rates: Rate[];
}

async function fetchRates(): Promise<RatesResponse> {
  const res = await fetch('/api/rates');
  if (!res.ok) throw new Error('rates fetch failed');
  return res.json();
}

function Sparkline({ seed, spot, up }: { seed: number; spot: number; up: boolean }) {
  const closes = seededCandles(seed, spot, 28).map((c) => c.c);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const pts = closes
    .map((v, i) => `${((i / (closes.length - 1)) * 68 + 2).toFixed(1)},${(20 - ((v - min) / range) * 16).toFixed(1)}`)
    .join(' ');
  return (
    <svg width="72" height="24" viewBox="0 0 72 24" aria-hidden>
      <polyline
        points={pts} fill="none" strokeWidth="1.6"
        stroke={up ? 'var(--up)' : 'var(--down)'}
      />
    </svg>
  );
}

const th = 'px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint';
const td = 'px-4 py-3.5 font-mono text-[13px] tabular-nums text-ink';

/**
 * Money-changer rate board. "We buy" is the rate the board pays you for
 * foreign currency (you sell foreign); "We sell" is what you pay to buy
 * foreign. The inverse column answers "how much foreign per RM 1".
 */
export default function BoardTable({ initial }: { initial: RatesResponse }) {
  const selected = useUiStore((s) => s.selectedPair);
  const setSelected = useUiStore((s) => s.setSelectedPair);

  const { data } = useQuery({
    queryKey: ['rates'],
    queryFn: fetchRates,
    initialData: initial,
    refetchInterval: 120_000,
  });

  const select = (code: string) => {
    setSelected(code);
    document
      .getElementById('featured')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line">
            <th className={th}>Currency</th>
            <th className={th}>We buy (MYR)</th>
            <th className={th}>We sell (MYR)</th>
            <th className={th}>Per RM 1</th>
            <th className={th}>24h</th>
            <th className={th}>7d</th>
            <th className={th}>Trend</th>
            <th className={th}></th>
          </tr>
        </thead>
        <tbody>
          {data.rates.map((r) => {
            const foreign = foreignCodeOf(r.code);
            const q = boardQuotes(r);
            const active = r.code === selected;
            const per100 = q.units === 100;
            return (
              <tr
                key={r.code}
                onClick={() => select(r.code)}
                className={`cursor-pointer border-b border-line transition last:border-0 hover:bg-surface2 ${
                  active ? 'bg-surface2' : ''
                }`}
              >
                <td className={`${td} font-sans font-bold`}>
                  {foreign}
                  <span className="ml-2 font-normal text-faint">
                    {currencyName(foreign)}
                    {per100 ? ' (per 100)' : ''}
                  </span>
                  {active && (
                    <span className="ml-2 rounded-full bg-highlightbg px-2 py-0.5 text-[10px] font-bold text-highlightink">
                      CHART
                    </span>
                  )}
                </td>
                <td className={td}>
                  {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))}
                </td>
                <td className={td}>
                  {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))}
                </td>
                <td className={`${td} text-muted`}>
                  {fmt(q.foreignPerRinggit, rateDp(q.foreignPerRinggit))} {foreign}
                </td>
                <td className={td} style={{ color: r.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
                  {fmtPct(r.chg24)}
                </td>
                <td className={td} style={{ color: r.chg7 >= 0 ? 'var(--up)' : 'var(--down)' }}>
                  {fmtPct(r.chg7)}
                </td>
                <td className={td}>
                  <Sparkline seed={pairByCode(r.code)!.seed} spot={r.spot} up={r.chg24 >= 0} />
                </td>
                <td className={td}>
                  <Link
                    href={`/currency/${r.code}`}
                    onClick={(e) => e.stopPropagation()}
                    className="whitespace-nowrap rounded-full border border-line px-3 py-1 font-sans text-[12px] font-semibold text-muted transition hover:border-linestrong hover:text-ink"
                  >
                    Details
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="border-t border-line px-4 py-2.5 text-[11px] text-faint">
        Buy/sell rates are based on the Bank Negara Malaysia daily publication
        ({data.asOf}); the buy–sell spread shown is indicative. JPY and THB are
        quoted per 100 units, following BNM convention. Trend sparkline is
        illustrative intraday colour, not an official intraday print.
      </div>
    </div>
  );
}

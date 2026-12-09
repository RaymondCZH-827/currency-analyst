'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { fmt, fmtPct, pairByCode, type Rate } from '@/lib/pairs';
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

export default function PairsTable({ initial }: { initial: RatesResponse }) {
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
            <th className={th}>Pair</th>
            <th className={th}>Last</th>
            <th className={th}>Bid</th>
            <th className={th}>Ask</th>
            <th className={th}>24h %</th>
            <th className={th}>7d %</th>
            <th className={th}>Trend</th>
            <th className={th}>High</th>
            <th className={th}>Low</th>
            <th className={th}></th>
          </tr>
        </thead>
        <tbody>
          {data.rates.map((r) => {
            const def = pairByCode(r.code)!;
            const active = r.code === selected;
            return (
              <tr
                key={r.code}
                onClick={() => select(r.code)}
                className={`cursor-pointer border-b border-line transition last:border-0 hover:bg-surface2 ${
                  active ? 'bg-surface2' : ''
                }`}
              >
                <td className={`${td} font-sans font-bold`}>
                  {r.label}
                  {active && (
                    <span className="ml-2 rounded-full bg-highlightbg px-2 py-0.5 text-[10px] font-bold text-highlightink">
                      CHART
                    </span>
                  )}
                </td>
                <td className={td}>{fmt(r.spot)}</td>
                <td className={`${td} text-muted`}>{fmt(r.bid)}</td>
                <td className={`${td} text-muted`}>{fmt(r.ask)}</td>
                <td className={td} style={{ color: r.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
                  {fmtPct(r.chg24)}
                </td>
                <td className={td} style={{ color: r.chg7 >= 0 ? 'var(--up)' : 'var(--down)' }}>
                  {fmtPct(r.chg7)}
                </td>
                <td className={td}>
                  <Sparkline seed={def.seed} spot={r.spot} up={r.chg24 >= 0} />
                </td>
                <td className={`${td} text-muted`}>{fmt(r.spot * 1.008)}</td>
                <td className={`${td} text-muted`}>{fmt(r.spot * 0.991)}</td>
                <td className={td}>
                  <Link
                    href={`/currency/${r.code}`}
                    onClick={(e) => e.stopPropagation()}
                    className="whitespace-nowrap rounded-full border border-line px-3 py-1 font-sans text-[12px] font-semibold text-muted transition hover:border-linestrong hover:text-ink"
                  >
                    Chart page
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="border-t border-line px-4 py-2.5 text-[11px] text-faint">
        Spot = Bank Negara Malaysia daily publication ({data.asOf}). Bid/Ask indicative
        around spot. High/Low and trend are illustrative intraday colours, not official prints.
      </div>
    </div>
  );
}

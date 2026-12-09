'use client';

import { useMemo, useState } from 'react';
import {
  boardQuotes,
  currencyName,
  foreignCodeOf,
  fmt,
  fmtPct,
  rateDp,
  type Rate,
} from '@/lib/pairs';

const fmtAmt = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 2 });

const fmtForeign = (n: number) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });

/**
 * Money-changer calculator: converts between MYR and a foreign currency at
 * the board's buy/sell rates. Buying foreign uses the sell rate (ask);
 * handing foreign over uses the buy rate (bid) — the spread is the cost of
 * the round trip, shown explicitly.
 */
export default function CurrencyConverter({ rates }: { rates: Rate[] }) {
  const [code, setCode] = useState(rates[0].code);
  const [direction, setDirection] = useState<'toForeign' | 'toMyr'>('toForeign');
  const [amount, setAmount] = useState('1000');

  const rate = rates.find((r) => r.code === code) ?? rates[0];
  const foreign = foreignCodeOf(rate.code);
  const q = boardQuotes(rate);

  const calc = useMemo(() => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return null;
    const result =
      direction === 'toForeign'
        ? amt * q.foreignPerRinggit
        : amt * q.ringgitPerForeignUnit;
    const midResult =
      direction === 'toForeign'
        ? (amt * q.units) / q.midPerQuote
        : (amt / q.units) * q.midPerQuote;
    const cost = Math.abs(midResult - result);
    const costPct =
      midResult > 0 ? ((midResult - result) / midResult) * 100 : 0;
    return { amt, result, cost, costPct };
  }, [amount, direction, q]);

  const dirBtn = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
      active
        ? 'bg-highlightbg text-highlightink'
        : 'text-muted hover:text-ink'
    }`;

  const swap = () =>
    setDirection((d) => (d === 'toForeign' ? 'toMyr' : 'toForeign'));

  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-[18px] font-bold tracking-tight text-ink">
            Currency converter
          </h3>
          <p className="mt-0.5 text-[13px] text-muted">
            Converts at the board buy/sell rates below — no fees added.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line p-1">
          <button onClick={() => setDirection('toForeign')} className={dirBtn(direction === 'toForeign')}>
            MYR → {foreign}
          </button>
          <button onClick={() => setDirection('toMyr')} className={dirBtn(direction === 'toMyr')}>
            {foreign} → MYR
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
            {direction === 'toForeign' ? 'You give (MYR)' : `You give (${foreign})`}
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-line bg-surface2 px-3.5 py-2.5 font-mono text-[17px] tabular-nums text-ink outline-none transition focus:border-linestrong"
          />
          <select
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="mt-2 w-full appearance-none rounded-xl border border-line bg-surface2 px-3.5 py-2.5 font-sans text-[14px] font-semibold text-ink outline-none transition focus:border-linestrong"
          >
            {rates.map((r) => (
              <option key={r.code} value={r.code} className="bg-surface">
                {foreignCodeOf(r.code)} — {currencyName(foreignCodeOf(r.code))}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={swap}
          aria-label="Swap conversion direction"
          className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface2 text-muted transition hover:border-linestrong hover:text-ink lg:mx-0"
        >
          ⇄
        </button>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
            {direction === 'toForeign'
              ? `You receive (${foreign})`
              : 'You receive (MYR)'}
          </label>
          <div className="mt-1.5 rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-[17px] font-bold tabular-nums text-ink">
            {calc
              ? direction === 'toForeign'
                ? fmtForeign(calc.result)
                : `RM ${fmtAmt(calc.result)}`
              : '—'}
          </div>
          <div className="mt-2 font-mono text-[12px] tabular-nums text-faint">
            {direction === 'toForeign' ? (
              <>
                1 MYR = {fmt(q.foreignPerRinggit, rateDp(q.foreignPerRinggit))} {foreign}
                {' '}· sell rate {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))} MYR per {q.units === 100 ? `100 ${foreign}` : `1 ${foreign}`}
              </>
            ) : (
              <>
                1 {foreign} = {fmt(q.ringgitPerForeignUnit, rateDp(q.ringgitPerForeignUnit))} MYR
                {' '}· buy rate {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} MYR per {q.units === 100 ? `100 ${foreign}` : `1 ${foreign}`}
              </>
            )}
          </div>
        </div>
      </div>

      {calc && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 font-mono text-[12px] tabular-nums text-faint">
          <span>
            Spread cost vs mid-market:{' '}
            <span className="font-semibold text-down">
              {direction === 'toForeign'
                ? `${fmtForeign(calc.cost)} ${foreign}`
                : `RM ${fmtAmt(calc.cost)}`}{' '}
              ({calc.costPct.toFixed(2)}%)
            </span>
          </span>
          <span>
            {rate.code} mid {fmt(rate.spot, rateDp(rate.spot))} ·{' '}
            <span style={{ color: rate.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
              {fmtPct(rate.chg24)}
            </span>{' '}
            <span className="font-normal">(24h)</span>
          </span>
          <span>Rates as of {rate.date}</span>
        </div>
      )}
    </div>
  );
}

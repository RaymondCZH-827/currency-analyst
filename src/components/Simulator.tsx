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

const fmtMYR = (n: number) =>
  `RM ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtSigned = (n: number) =>
  `${n >= 0 ? '+' : '−'}${fmtMYR(Math.abs(n))}`;
const fmtForeignAmt = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 2 });

const inputCls =
  'w-full rounded-xl border border-line bg-surface2 px-3.5 py-2.5 font-mono text-[15px] tabular-nums text-ink outline-none transition focus:border-linestrong';

/**
 * Round-trip exchange cost explorer: "I have RM X — what do I get, and what
 * do I get back if I exchange it straight back?" Uses the board's real
 * buy/sell spread instead of the old trading P&L simulation.
 */
export default function Simulator({ rates }: { rates: Rate[] }) {
  const [code, setCode] = useState(rates[0].code);
  const [amount, setAmount] = useState('10000');
  const [feePct, setFeePct] = useState(0);

  const rate = rates.find((r) => r.code === code) ?? rates[0];
  const foreign = foreignCodeOf(rate.code);
  const q = boardQuotes(rate);

  const calc = useMemo(() => {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0) return null;
    const feeMul = 1 - feePct / 100;
    // Out: spend MYR at the sell rate.
    const foreignBought = amt * q.foreignPerRinggit * feeMul;
    // Back: sell that foreign back at the buy rate.
    const myrBack = foreignBought * q.ringgitPerForeignUnit;
    const spreadCost = amt - myrBack;
    const spreadCostPct = amt > 0 ? (spreadCost / amt) * 100 : 0;
    return { amt, foreignBought, myrBack, spreadCost, spreadCostPct };
  }, [amount, feePct, q]);

  const card = 'rounded-2xl border border-line bg-surface px-5 py-4';
  const kpiLabel = 'text-[11px] font-bold uppercase tracking-[0.08em] text-faint';

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Inputs */}
        <div className="space-y-4 rounded-2xl border border-line bg-surface px-5 py-5">
          <div>
            <label className={kpiLabel}>Currency (board rates)</label>
            <select
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${inputCls} mt-1.5 appearance-none font-sans font-semibold`}
            >
              {rates.map((r) => (
                <option key={r.code} value={r.code} className="bg-surface">
                  {foreignCodeOf(r.code)} — {currencyName(foreignCodeOf(r.code))}
                </option>
              ))}
            </select>
            <div className="mt-1.5 font-mono text-[12px] tabular-nums text-faint">
              We buy {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} · We sell{' '}
              {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))} · {fmtPct(rate.chg24)}
            </div>
          </div>

          <div>
            <label className={kpiLabel}>Amount (MYR)</label>
            <input
              type="number" min="0" step="100" value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} mt-1.5`}
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {['100', '500', '1000', '5000', '10000'].map((v) => (
                <button
                  key={v}
                  onClick={() => setAmount(v)}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[12px] tabular-nums transition ${
                    amount === v
                      ? 'border-transparent bg-highlightbg text-highlightink'
                      : 'border-line text-muted hover:border-linestrong hover:text-ink'
                  }`}
                >
                  RM {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className={kpiLabel}>Counter fee / commission</label>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-muted">
                {feePct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range" min="0" max="3" step="0.1" value={feePct}
              onChange={(e) => setFeePct(parseFloat(e.target.value))}
              className="mt-2 w-full accent-[#EAB308]"
            />
            <div className="mt-1 text-[12px] text-faint">
              Optional extra charge on top of the buy/sell spread (0% = spread only).
            </div>
          </div>
        </div>

        {/* Results */}
        <div>
          {calc ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={card}>
                  <div className={kpiLabel}>You spend</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-ink">
                    {fmtMYR(calc.amt)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    at sell rate {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))}
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>You receive</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-up">
                    {fmtForeignAmt(calc.foreignBought)}{' '}
                    <span className="text-[13px] font-semibold text-faint">{foreign}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    1 MYR = {fmt(q.foreignPerRinggit, rateDp(q.foreignPerRinggit))} {foreign}
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>If you convert back</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-ink">
                    {fmtMYR(calc.myrBack)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    at buy rate {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))}
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>Round-trip cost</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-down">
                    {fmtSigned(-calc.spreadCost)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    {calc.spreadCostPct.toFixed(2)}% of amount
                    {feePct > 0 ? ` · incl. ${feePct.toFixed(1)}% fee` : ''}
                  </div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Amount (MYR)</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">You receive ({foreign})</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Back to MYR</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[100, 500, 1000, 5000, 10000, 50000].map((amtMyr) => {
                      const fb = amtMyr * q.foreignPerRinggit * (1 - feePct / 100);
                      const back = fb * q.ringgitPerForeignUnit;
                      const cost = amtMyr - back;
                      const pct = amtMyr > 0 ? (cost / amtMyr) * 100 : 0;
                      return (
                        <tr key={amtMyr} className="border-b border-line last:border-0">
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-ink">{fmtMYR(amtMyr)}</td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-ink">{fmtForeignAmt(fb)} {foreign}</td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-muted">{fmtMYR(back)}</td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-down">
                            {fmtSigned(-cost)} ({pct.toFixed(2)}%)
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-linestrong bg-surface px-5 py-10 text-center text-[13px] text-faint">
              Enter an amount to see what you would receive.
            </div>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-faint">
            Indicative only — assumes conversion at the board buy/sell rates
            (based on the daily reference mid-rate), plus the optional fee
            above. Actual counter rates may differ. Not financial advice.
          </p>
        </div>
      </div>
    </div>
  );
}

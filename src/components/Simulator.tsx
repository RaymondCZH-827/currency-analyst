'use client';

import { useMemo, useState } from 'react';
import { fmt, fmtPct, type Rate } from '@/lib/pairs';

const fmtMYR = (n: number) =>
  `RM ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtSigned = (n: number) =>
  `${n >= 0 ? '+' : '−'}${fmtMYR(Math.abs(n)).replace('RM ', 'RM ')}`;

const inputCls =
  'w-full rounded-xl border border-line bg-surface2 px-3.5 py-2.5 font-mono text-[15px] tabular-nums text-ink outline-none transition focus:border-linestrong';

export default function Simulator({ rates }: { rates: Rate[] }) {
  const [code, setCode] = useState(rates[0].code);
  const [dir, setDir] = useState<'long' | 'short'>('long');
  const [amount, setAmount] = useState('10000');
  const [entry, setEntry] = useState(String(rates[0].spot));
  const [targetPct, setTargetPct] = useState(2);
  const [stopPct, setStopPct] = useState(1);

  const rate = rates.find((r) => r.code === code) ?? rates[0];
  const foreign = rate.label.split(' ')[0];

  // Reset the entry price when the pair changes. Adjusting state during
  // render (React's recommended prev-prop pattern) replaces an effect that
  // called setState (react-hooks/set-state-in-effect).
  const [prevCode, setPrevCode] = useState(code);
  if (code !== prevCode) {
    setPrevCode(code);
    setEntry(String(rate.spot));
  }

  const calc = useMemo(() => {
    const amt = parseFloat(amount) || 0;
    const ent = parseFloat(entry) || 0;
    if (amt <= 0 || ent <= 0) return null;
    const qty = amt / ent;
    const sgn = dir === 'long' ? 1 : -1;
    const targetPrice = ent * (1 + (sgn * targetPct) / 100);
    const stopPrice = ent * (1 - (sgn * stopPct) / 100);
    const targetPnl = sgn * qty * (targetPrice - ent);
    const stopPnl = sgn * qty * (stopPrice - ent);
    return { amt, ent, qty, targetPrice, stopPrice, targetPnl, stopPnl, sgn };
  }, [amount, entry, dir, targetPct, stopPct]);

  const scenarios = [-5, -2, -1, -0.5, 0.5, 1, 2, 5];

  const card = 'rounded-2xl border border-line bg-surface px-5 py-4';
  const kpiLabel = 'text-[11px] font-bold uppercase tracking-[0.08em] text-faint';

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* Inputs */}
        <div className="space-y-4 rounded-2xl border border-line bg-surface px-5 py-5">
          <div>
            <label className={kpiLabel}>Pair (BNM spot)</label>
            <select
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${inputCls} mt-1.5 appearance-none font-sans font-semibold`}
            >
              {rates.map((r) => (
                <option key={r.code} value={r.code} className="bg-surface">
                  {r.code} — {fmt(r.spot)}
                </option>
              ))}
            </select>
            <div className="mt-1.5 font-mono text-[12px] tabular-nums text-faint">
              Bid {fmt(rate.bid)} · Ask {fmt(rate.ask)} · {fmtPct(rate.chg24)}
            </div>
          </div>

          <div>
            <label className={kpiLabel}>Direction</label>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-full border border-line p-1">
              <button
                onClick={() => setDir('long')}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
                  dir === 'long' ? 'bg-highlightbg text-highlightink' : 'text-muted hover:text-ink'
                }`}
              >
                ▲ Buy {foreign}
              </button>
              <button
                onClick={() => setDir('short')}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
                  dir === 'short' ? 'bg-highlightbg text-highlightink' : 'text-muted hover:text-ink'
                }`}
              >
                ▼ Sell {foreign}
              </button>
            </div>
          </div>

          <div>
            <label className={kpiLabel}>Amount (MYR)</label>
            <input
              type="number" min="0" step="100" value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} mt-1.5`}
            />
          </div>

          <div>
            <label className={kpiLabel}>Entry rate (MYR per {foreign})</label>
            <input
              type="number" step="any" value={entry}
              onChange={(e) => setEntry(e.target.value)}
              className={`${inputCls} mt-1.5`}
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className={kpiLabel}>Target move</label>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-up">+{targetPct.toFixed(1)}%</span>
            </div>
            <input
              type="range" min="0.1" max="10" step="0.1" value={targetPct}
              onChange={(e) => setTargetPct(parseFloat(e.target.value))}
              className="mt-2 w-full accent-[#10B981]"
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className={kpiLabel}>Stop move</label>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-down">−{stopPct.toFixed(1)}%</span>
            </div>
            <input
              type="range" min="0.1" max="10" step="0.1" value={stopPct}
              onChange={(e) => setStopPct(parseFloat(e.target.value))}
              className="mt-2 w-full accent-[#EF4444]"
            />
          </div>
        </div>

        {/* Results */}
        <div>
          {calc ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={card}>
                  <div className={kpiLabel}>Position size</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-ink">
                    {calc.qty.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                    <span className="text-[13px] font-semibold text-faint">{foreign}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    for {fmtMYR(calc.amt)} @ {fmt(calc.ent)}
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>Target price</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-up">
                    {fmt(calc.targetPrice)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    P&amp;L <span className="font-semibold text-up">{fmtSigned(calc.targetPnl)}</span>
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>Stop price</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-down">
                    {fmt(calc.stopPrice)}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] tabular-nums text-faint">
                    P&amp;L <span className="font-semibold text-down">{fmtSigned(calc.stopPnl)}</span>
                  </div>
                </div>
                <div className={card}>
                  <div className={kpiLabel}>Reward : risk</div>
                  <div className="mt-1 font-mono text-[20px] font-bold tabular-nums text-ink">
                    {(targetPct / stopPct).toFixed(2)} : 1
                  </div>
                  <div className="mt-0.5 text-[12px] text-faint">target {targetPct.toFixed(1)}% vs stop {stopPct.toFixed(1)}%</div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Move in {rate.code}</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">Rate</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">P&amp;L (MYR)</th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-faint">P&amp;L on amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenarios.map((m) => {
                      const price = calc.ent * (1 + m / 100);
                      const pnl = calc.sgn * calc.qty * (price - calc.ent);
                      return (
                        <tr key={m} className="border-b border-line last:border-0">
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums" style={{ color: pnl >= 0 ? 'var(--up)' : 'var(--down)' }}>
                            {m >= 0 ? '+' : '−'}{Math.abs(m)}%
                          </td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-ink">{fmt(price)}</td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums" style={{ color: pnl >= 0 ? 'var(--up)' : 'var(--down)' }}>
                            {fmtSigned(pnl)}
                          </td>
                          <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-muted">
                            {pnl >= 0 ? '+' : '−'}{Math.abs((pnl / calc.amt) * 100).toFixed(2)}%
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
              Enter an amount and entry rate to see the simulation.
            </div>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-faint">
            Simulation only — assumes the full MYR amount converts at the entry rate,
            ignores spreads, fees and slippage, and uses BNM&apos;s daily spot as the
            starting point. Not financial advice.
          </p>
        </div>
      </div>
    </div>
  );
}

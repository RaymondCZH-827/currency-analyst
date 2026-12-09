'use client';

import { useState } from 'react';
import { boardQuotes, fmt, fmtPct, rateDp } from '@/lib/pairs';
import { BNM_OPR, policyFor } from '@/lib/policyRates';
import type { Indicators, Signal, Verdict } from '@/lib/indicators';
import { buildTemplateNarration } from '@/lib/narrate';

export interface AnalystPairData {
  code: string;
  label: string;
  spot: number;
  bid: number;
  ask: number;
  chg24: number;
  ind: Indicators;
  signal: Signal;
  rows: { name: string; value: string; verdict: Verdict }[];
  source: string;
  date: string;
}

const verdictStyle: Record<Verdict, string> = {
  Bullish: 'border-up/40 text-up',
  Bearish: 'border-down/40 text-down',
  Neutral: 'border-line text-muted',
  Caution: 'border-linestrong text-ink',
};

function dirColor(dir: string) {
  return dir === 'BUY' ? 'var(--up)' : dir === 'SELL' ? 'var(--down)' : 'var(--muted)';
}

function RsiGauge({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div>
      <div className="relative h-2.5 rounded-full" style={{
        background: 'linear-gradient(90deg, rgba(239,68,68,0.55) 0%, rgba(169,179,191,0.35) 30%, rgba(169,179,191,0.35) 70%, rgba(16,185,129,0.55) 100%)',
      }}>
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-highlightbg"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] tabular-nums text-faint">
        <span>0 oversold</span>
        <span>50</span>
        <span>100 overbought</span>
      </div>
    </div>
  );
}

export default function AnalystClient({
  pairs,
  defaultPair,
  claudeNarration,
}: {
  pairs: AnalystPairData[];
  defaultPair: string;
  claudeNarration?: string | null;
}) {
  const [selected, setSelected] = useState(defaultPair);
  const p = pairs.find((x) => x.code === selected) ?? pairs[0];
  const pol = policyFor(p.code);
  const diff = pol && pol.ratePct != null ? pol.ratePct - BNM_OPR : null;
  const sig = p.signal;
  const sigSymbol = sig.dir === 'BUY' ? '▲' : sig.dir === 'SELL' ? '▼' : '●';
  const q = boardQuotes({ code: p.code, label: p.label, spot: p.spot, bid: p.bid, ask: p.ask, chg24: p.chg24, chg7: 0, date: p.date });
  const useClaude = p.code === defaultPair && !!claudeNarration;
  const narration = useClaude
    ? (claudeNarration as string)
    : buildTemplateNarration({
        code: p.code,
        spot: p.spot,
        chg24: p.chg24,
        ind: p.ind,
        signal: sig,
        diffPct: diff,
        foreignBank: pol?.centralBank ?? 'Foreign central bank',
      });

  const pill = (active: boolean, label: string) => (
    <button
      onClick={() => setSelected(label)}
      className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
        active
          ? 'border-transparent bg-highlightbg text-highlightink'
          : 'border-line text-muted hover:border-linestrong hover:text-ink'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-1.5">
        {pairs.map((x) => pill(x.code === p.code, x.code))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Price + RSI */}
        <div className="rounded-2xl border border-line bg-surface px-5 py-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
            {p.label} · Mid-rate
          </div>
          <div className="mt-1 font-mono text-[28px] font-bold tabular-nums text-ink">
            {fmt(p.spot, rateDp(p.spot))}
          </div>
          <div className="font-mono text-[13px] font-semibold tabular-nums" style={{ color: p.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
            {fmtPct(p.chg24)}
            <span className="ml-2 font-normal text-faint">Daily {p.date}</span>
          </div>
          <div className="mt-2 font-mono text-[12px] tabular-nums text-faint">
            We buy {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} · We sell{' '}
            {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))}
          </div>
          <div className="mt-5">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">RSI (14)</span>
              <span className="font-mono text-[15px] font-bold tabular-nums text-ink">{p.ind.rsi.toFixed(1)}</span>
            </div>
            <RsiGauge value={p.ind.rsi} />
          </div>
          <div className="mt-5 space-y-1.5 border-t border-line pt-4">
            {p.rows.map((r) => (
              <div key={r.name} className="flex items-center justify-between gap-3">
                <span className="text-[13px] text-muted">{r.name}</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[12px] tabular-nums text-ink">{r.value}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${verdictStyle[r.verdict]}`}>
                    {r.verdict}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Signal */}
        <div className="rounded-2xl border border-line bg-surface px-5 py-4">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
            Rule-based signal · {p.code}
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-[26px] font-extrabold tracking-tight" style={{ color: dirColor(sig.dir) }}>
              {sigSymbol} {sig.dir} {p.code}
            </span>
            <span className="font-mono text-[15px] font-bold tabular-nums text-muted">{sig.confidence}%</span>
          </div>
          <ul className="mt-3 space-y-1.5">
            {sig.rationale.slice(1).map((line, i) => (
              <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-muted">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-faint" />
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-4 border-t border-line pt-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
              Summary {useClaude ? '· AI-generated (Claude)' : '· auto-generated from indicators'}
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{narration}</p>
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-faint">
            Composite of RSI, MACD, 50-day trend and Bollinger position on
            daily reference rates. Educational simplification, not financial advice.
          </p>
        </div>

        {/* Levels + differentials */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface px-5 py-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
              Key levels (30-day, daily rates)
            </div>
            <div className="mt-3 space-y-2 font-mono text-[13px] tabular-nums">
              <div className="flex justify-between">
                <span className="font-sans text-muted">Resistance</span>
                <span className="font-semibold text-down">{fmt(p.ind.resistance30)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-muted">Mid-rate</span>
                <span className="font-semibold text-ink">{fmt(p.spot)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-muted">50-day average</span>
                <span className="text-muted">{fmt(p.ind.sma50)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-muted">Support</span>
                <span className="font-semibold text-up">{fmt(p.ind.support30)}</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface px-5 py-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
              Policy-rate differential
            </div>
            <div className="mt-2 text-[13px] leading-relaxed text-muted">
              {pol ? (
                <>
                  {pol.centralBank} {pol.ratePct != null ? `${pol.ratePct.toFixed(2)}%` : 'NEER-based'} · BNM {BNM_OPR.toFixed(2)}% ·{' '}
                  <b className="text-ink">
                    {diff != null ? `${diff >= 0 ? '+' : '−'}${Math.abs(diff).toFixed(2)}%` : 'n/a'}
                  </b>
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="mt-1 text-[12px] text-faint">{pol?.meetingNote}</div>
            <div className="mt-3 border-t border-line pt-3 font-mono text-[11px] tabular-nums text-faint">
              We buy {fmt(p.bid, rateDp(p.bid))} · We sell {fmt(p.ask, rateDp(p.ask))} · {p.source}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { boardQuotes, currencyName, foreignCodeOf, fmt, fmtPct, pairByCode, rateDp, type Rate } from '@/lib/pairs';
import { useUiStore } from '@/lib/store';
import PairChart from './PairChart';

export default function FeaturedChart({ rates }: { rates: Rate[] }) {
  const selected = useUiStore((s) => s.selectedPair);
  const setSelected = useUiStore((s) => s.setSelectedPair);
  const def = pairByCode(selected) ?? pairByCode('USDMYR')!;
  const rate = rates.find((r) => r.code === def.code) ?? rates[0];
  const foreign = foreignCodeOf(rate.code);
  const q = boardQuotes(rate);
  const up = rate.chg24 >= 0;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {rates.map((r) => (
          <button
            key={r.code}
            onClick={() => setSelected(r.code)}
            className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
              r.code === def.code
                ? 'border-transparent bg-highlightbg text-highlightink'
                : 'border-line text-muted hover:border-linestrong hover:text-ink'
            }`}
          >
            {foreignCodeOf(r.code)}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-x-5 gap-y-1">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint">
            {foreign} · {currencyName(foreign)} · mid-rate
          </div>
          <div className="font-mono text-[34px] font-bold leading-tight tabular-nums text-ink">
            {fmt(rate.spot, rateDp(rate.spot))}
          </div>
        </div>
        <div
          className="pb-1.5 font-mono text-[15px] font-semibold tabular-nums"
          style={{ color: up ? 'var(--up)' : 'var(--down)' }}
        >
          {fmtPct(rate.chg24)}
        </div>
        <div className="pb-1.5 font-mono text-[12px] tabular-nums text-faint">
          We buy {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} · We sell{' '}
          {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))} MYR{q.units === 100 ? ` per 100 ${foreign}` : ''} ·
          1 MYR = {fmt(q.foreignPerRinggit, rateDp(q.foreignPerRinggit))} {foreign} · {rate.date}
        </div>
      </div>

      <PairChart key={def.code} seed={def.seed} spot={rate.spot} />
    </div>
  );
}

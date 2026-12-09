import { boardQuotes, currencyName, foreignCodeOf, fmt, fmtPct, rateDp, type Rate } from '@/lib/pairs';

export default function Ticker({ rates }: { rates: Rate[] }) {
  const items = [...rates, ...rates]; // duplicated for seamless CSS loop
  return (
    <div className="overflow-hidden border-b border-line bg-surface">
      <div className="tape-track">
        {items.map((r, i) => {
          const foreign = foreignCodeOf(r.code);
          const q = boardQuotes(r);
          return (
            <span
              key={i}
              className="flex items-center gap-2 whitespace-nowrap px-5 py-2 font-mono text-[12px] tabular-nums"
            >
              <span className="font-semibold text-ink">
                {foreign} <span className="font-normal text-faint">{currencyName(foreign)}</span>
              </span>
              <span className="text-muted">
                Buy {fmt(q.buyPerQuote, rateDp(q.buyPerQuote))} · Sell{' '}
                {fmt(q.sellPerQuote, rateDp(q.sellPerQuote))}
              </span>
              <span style={{ color: r.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
                {fmtPct(r.chg24)}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

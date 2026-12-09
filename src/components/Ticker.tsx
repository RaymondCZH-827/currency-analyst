import { fmt, fmtPct, type Rate } from '@/lib/pairs';

export default function Ticker({ rates }: { rates: Rate[] }) {
  const items = [...rates, ...rates]; // duplicated for seamless CSS loop
  return (
    <div className="overflow-hidden border-b border-line bg-surface">
      <div className="tape-track">
        {items.map((r, i) => (
          <span
            key={i}
            className="flex items-center gap-2 whitespace-nowrap px-5 py-2 font-mono text-[12px] tabular-nums"
          >
            <span className="font-semibold text-ink">{r.code}</span>
            <span className="text-muted">{fmt(r.spot)}</span>
            <span style={{ color: r.chg24 >= 0 ? 'var(--up)' : 'var(--down)' }}>
              {fmtPct(r.chg24)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

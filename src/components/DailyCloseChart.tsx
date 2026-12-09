'use client';

// Real BNM daily-close chart (official published rates, not illustrative).
// Range buttons slice the synced history; hover shows date/close/day change.

import { useId, useMemo, useState } from 'react';
import { fmt } from '@/lib/pairs';
import type { HistoryPoint } from '@/lib/bnm';

const W = 960;
const H = 340;
const PAD = { l: 14, r: 86, t: 16, b: 32 };
const RANGES = [
  { label: '1M', n: 22 },
  { label: '3M', n: 66 },
  { label: '6M', n: 126 },
  { label: '1Y', n: 252 },
  { label: 'ALL', n: Infinity },
];

export default function DailyCloseChart({ points }: { points: HistoryPoint[] }) {
  const [rangeN, setRangeN] = useState(126);
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/[:]/g, '');

  const data = useMemo(
    () => (rangeN === Infinity ? points : points.slice(-rangeN)),
    [points, rangeN],
  );

  if (data.length < 2) {
    return (
      <div className="py-10 text-center text-[13px] text-faint">
        Daily history unavailable for this pair right now.
      </div>
    );
  }

  const lo = Math.min(...data.map((p) => p.close));
  const hi = Math.max(...data.map((p) => p.close));
  const span = hi - lo || 1;
  const min = lo - span * 0.07;
  const max = hi + span * 0.07;

  const x = (i: number) =>
    Math.round(PAD.l + (i / (data.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) =>
    Math.round(PAD.t + ((max - v) / (max - min)) * (H - PAD.t - PAD.b));

  const pts = data.map((p, i) => `${x(i)},${y(p.close)}`).join(' ');
  const area = `${PAD.l},${H - PAD.b} ${pts} ${x(data.length - 1)},${H - PAD.b}`;
  const gridVals = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4);
  const labelIdx = [0, 0.5, 1].map((f) => Math.round(f * (data.length - 1)));

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round(((fx - PAD.l) / (W - PAD.l - PAD.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const hp = hover != null ? data[hover] : null;
  const hpPrev = hover != null && hover > 0 ? data[hover - 1].close : hp?.close;
  const hpChg = hp && hpPrev ? ((hp.close / hpPrev - 1) * 100) : 0;
  const last = data[data.length - 1];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border border-line p-1">
          {RANGES.map((r) => (
            <button
              key={r.label}
              onClick={() => setRangeN(r.n)}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition ${
                rangeN === r.n
                  ? 'bg-highlightbg text-highlightink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <span className="ml-auto hidden text-[12px] text-faint sm:block">
          {data.length} official closes · {data[0].date} → {last.date}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full"
          style={{ height: 340 }}
          preserveAspectRatio="none"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label="BNM daily closing rates chart"
        >
          <defs>
            <linearGradient
              id={`dc-${gid}`}
              gradientUnits="userSpaceOnUse"
              x1="0" y1={PAD.t} x2="0" y2={H - PAD.b}
            >
              <stop offset="0" stopColor="rgba(255,255,255,0.10)" />
              <stop offset="1" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {gridVals.map((v, i) => (
            <g key={i}>
              <line
                x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)}
                stroke="rgba(255,255,255,0.12)" strokeWidth="1"
                strokeDasharray="3 5" shapeRendering="crispEdges"
              />
              <text
                x={W - PAD.r + 10} y={y(v) + 4}
                fontSize="12.5" fontWeight="600" fill="#7E8894"
                fontFamily="var(--font-plex-mono)"
              >
                {fmt(v)}
              </text>
            </g>
          ))}

          <polygon points={area} fill={`url(#dc-${gid})`} />
          <polyline
            points={pts} fill="none" stroke="#FFFFFF" strokeWidth="2.5"
            strokeLinejoin="round" strokeLinecap="round"
          />
          <circle
            cx={x(data.length - 1)} cy={y(last.close)} r="5"
            fill="#FFFFFF" stroke="#16191F" strokeWidth="2"
          />

          <g>
            <rect x={W - PAD.r + 4} y={y(last.close) - 12} width="76" height="24" rx="5" fill="#FFFFFF" />
            <text
              x={W - PAD.r + 42} y={y(last.close) + 4.5}
              textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#16191F"
              fontFamily="var(--font-plex-mono)"
            >
              {fmt(last.close)}
            </text>
          </g>

          {labelIdx.map((idx, i) => (
            <text
              key={i}
              x={x(idx)} y={H - 8}
              textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#7E8894"
              fontFamily="var(--font-plex-mono)"
            >
              {data[idx].date}
            </text>
          ))}

          {hover != null && (
            <line
              x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b}
              stroke="#7E8894" strokeWidth="1" strokeDasharray="4 4"
            />
          )}
        </svg>

        {hp && hover != null && (
          <div
            className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg border border-line bg-surface2 px-3 py-2 shadow-xl"
            style={{ left: `${(x(hover) / W) * 100}%` }}
          >
            <div className="font-mono text-[11px] text-faint">{hp.date}</div>
            <div className="font-mono text-[12px] tabular-nums text-ink">
              Close {fmt(hp.close)}{' '}
              <span style={{ color: hpChg >= 0 ? 'var(--up)' : 'var(--down)' }}>
                {hpChg >= 0 ? '+' : '−'}{Math.abs(hpChg).toFixed(2)}%
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

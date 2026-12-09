'use client';

// Interactive rate-history chart (line / candles), ported from the approved
// dummy. The path is a seeded illustrative series anchored to the latest
// daily reference rate (mid-market); timeframe + type switching and hover
// crosshair/tooltip are fully client-side.

import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { seededCandles, TF_POINTS, type Candle } from '@/lib/series';
import { fmt } from '@/lib/pairs';

// "Now" is client-only (server snapshot 0 renders empty time labels, no
// hydration mismatch); useSyncExternalStore replaces a mount effect that
// called setState (react-hooks/set-state-in-effect). The snapshot is
// cached so getSnapshot returns a stable value across renders.
let cachedNowMs = 0;
function getNowSnapshot(): number {
  if (!cachedNowMs) cachedNowMs = Date.now();
  return cachedNowMs;
}
const getServerNow = () => 0;
const emptySubscribe = () => () => {};

const TFS = Object.keys(TF_POINTS);
const W = 960;
const H = 420;
const PAD = { l: 14, r: 86, t: 18, b: 34 };
const C = {
  ink: '#FFFFFF',
  paper: '#16191F',
  grid: 'rgba(255,255,255,0.12)',
  muted: '#7E8894',
  up: '#10B981',
  down: '#EF4444',
};

function timeLabel(i: number, n: number, tf: string, nowMs: number, tSec?: number): string {
  if (tSec) {
    const d = new Date(tSec * 1000);
    const p = (x: number) => String(x).padStart(2, '0');
    return tf === '1D' || tf === '1W'
      ? `${p(d.getHours())}:${p(d.getMinutes())}`
      : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  if (!nowMs) return '';
  const steps: Record<string, number> = {
    '1D': 30 * 60e3, '1W': 3 * 3600e3, '1M': 12 * 3600e3,
    '3M': 36 * 3600e3, '6M': 3 * 86400e3, '1Y': 7 * 86400e3, 'ALL': 30 * 86400e3,
  };
  const d = new Date(nowMs - (n - 1 - i) * (steps[tf] ?? 3600e3));
  const p = (x: number) => String(x).padStart(2, '0');
  return tf === '1D'
    ? `${p(d.getHours())}:${p(d.getMinutes())}`
    : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function PairChart({
  seed,
  spot,
  compact = false,
  realSeries,
}: {
  seed: number;
  spot: number;
  compact?: boolean;
  realSeries?: Partial<Record<string, Candle[]>>;
}) {
  const [tf, setTf] = useState('1D');
  const [type, setType] = useState<'line' | 'candles'>('line');
  const [hover, setHover] = useState<number | null>(null);
  const nowMs = useSyncExternalStore(emptySubscribe, getNowSnapshot, getServerNow);
  const gid = useId().replace(/[:]/g, '');

  const points = TF_POINTS[tf];
  const candles: Candle[] = useMemo(() => {
    const real = realSeries?.[tf];
    if (real && real.length > 1) return real;
    return seededCandles(seed + points, spot, points);
  }, [seed, spot, points, tf, realSeries]);
  const usingReal = !!(realSeries?.[tf] && realSeries[tf]!.length > 1);

  const lo = Math.min(...candles.map((c) => c.l));
  const hi = Math.max(...candles.map((c) => c.h));
  const span = hi - lo || 1;
  const min = lo - span * 0.06;
  const max = hi + span * 0.06;

  const x = (i: number) =>
    Math.round(PAD.l + (i / (candles.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) =>
    Math.round(PAD.t + ((max - v) / (max - min)) * (H - PAD.t - PAD.b));

  const closesPts = candles.map((c, i) => `${x(i)},${y(c.c)}`).join(' ');
  const areaPts = `${PAD.l},${H - PAD.b} ${closesPts} ${x(candles.length - 1)},${H - PAD.b}`;
  const bw = Math.max(3, Math.round(((W - PAD.l - PAD.r) / candles.length) * 0.62));

  const gridVals = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4);
  const labelIdx = [0, 0.25, 0.5, 0.75, 1].map((f) =>
    Math.round(f * (candles.length - 1)),
  );

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.round(
      ((fx - PAD.l) / (W - PAD.l - PAD.r)) * (candles.length - 1),
    );
    setHover(Math.max(0, Math.min(candles.length - 1, idx)));
  };

  const hc = hover != null ? candles[hover] : null;
  const last = candles[candles.length - 1];

  const segBtn = (active: boolean) =>
    `rounded-full px-3 py-1 text-[12px] font-semibold transition ${
      active
        ? 'bg-highlightbg text-highlightink'
        : 'text-muted hover:text-ink'
    }`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border border-line p-1">
          {TFS.map((t) => (
            <button key={t} onClick={() => setTf(t)} className={segBtn(tf === t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line p-1">
          <button onClick={() => setType('line')} className={segBtn(type === 'line')}>
            LINE
          </button>
          <button onClick={() => setType('candles')} className={segBtn(type === 'candles')}>
            CANDLES
          </button>
        </div>
        <span className="ml-auto hidden text-[12px] text-faint sm:block">
          {usingReal
            ? 'Intraday via Yahoo Finance · mid-rate in header'
            : 'Intraday path illustrative · last = mid-rate'}
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full"
          style={{ height: compact ? 300 : 420 }}
          preserveAspectRatio="none"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label="Exchange rate chart"
        >
          <defs>
            <linearGradient
              id={`area-${gid}`}
              gradientUnits="userSpaceOnUse"
              x1="0" y1={PAD.t} x2="0" y2={H - PAD.b}
            >
              <stop offset="0" stopColor="rgba(255,255,255,0.10)" />
              <stop offset="1" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {/* gridlines + y labels */}
          {gridVals.map((v, i) => (
            <g key={i}>
              <line
                x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)}
                stroke={C.grid} strokeWidth="1" strokeDasharray="3 5"
                shapeRendering="crispEdges"
              />
              <text
                x={W - PAD.r + 10} y={y(v) + 4}
                fontSize="12.5" fontWeight="600" fill={C.muted}
                fontFamily="var(--font-plex-mono)"
              >
                {fmt(v)}
              </text>
            </g>
          ))}

          {type === 'line' ? (
            <>
              <polygon points={areaPts} fill={`url(#area-${gid})`} />
              <polyline
                points={closesPts} fill="none"
                stroke={C.ink} strokeWidth="3"
                strokeLinejoin="round" strokeLinecap="round"
              />
              <circle
                cx={x(candles.length - 1)} cy={y(last.c)} r="5"
                fill={C.ink} stroke={C.paper} strokeWidth="2"
              />
            </>
          ) : (
            candles.map((c, i) => {
              const col = c.c >= c.o ? C.up : C.down;
              return (
                <g key={i}>
                  <line
                    x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)}
                    stroke={col} strokeWidth="1.6"
                  />
                  <rect
                    x={Math.round(x(i) - bw / 2)} y={y(Math.max(c.o, c.c))}
                    width={bw} height={Math.max(2, Math.abs(y(c.o) - y(c.c)))}
                    fill={col}
                  />
                </g>
              );
            })
          )}

          {/* last value tag */}
          <g>
            <rect
              x={W - PAD.r + 4} y={y(last.c) - 12}
              width="76" height="24" rx="5" fill={C.ink}
            />
            <text
              x={W - PAD.r + 42} y={y(last.c) + 4.5}
              textAnchor="middle" fontSize="12.5" fontWeight="700"
              fill={C.paper} fontFamily="var(--font-plex-mono)"
            >
              {fmt(last.c)}
            </text>
          </g>

          {/* x labels */}
          {labelIdx.map((idx, i) => (
            <text
              key={i}
              x={x(idx)} y={H - 10}
              textAnchor="middle" fontSize="12.5" fontWeight="600"
              fill={C.muted} fontFamily="var(--font-plex-mono)"
            >
              {timeLabel(idx, candles.length, tf, nowMs, candles[idx].t)}
            </text>
          ))}

          {/* hover crosshair */}
          {hover != null && (
            <line
              x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b}
              stroke={C.muted} strokeWidth="1" strokeDasharray="4 4"
            />
          )}
        </svg>

        {hc && hover != null && (
          <div
            className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-lg border border-line bg-surface2 px-3 py-2 shadow-xl"
            style={{ left: `${(x(hover) / W) * 100}%` }}
          >
            <div className="font-mono text-[11px] text-faint">
              {timeLabel(hover, candles.length, tf, nowMs, candles[hover].t)}
            </div>
            <div className="font-mono text-[12px] tabular-nums text-ink">
              O {fmt(hc.o)} · H {fmt(hc.h)}
            </div>
            <div className="font-mono text-[12px] tabular-nums text-ink">
              L {fmt(hc.l)} · C{' '}
              <span style={{ color: hc.c >= hc.o ? C.up : C.down }}>{fmt(hc.c)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

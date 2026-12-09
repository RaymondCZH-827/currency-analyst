'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { buildCalendar, type CalEvent, type NewsItem } from '@/lib/news';

// The calendar is built relative to "today", so it must be client-only:
// the server snapshot is empty (renders the loading placeholder, no
// hydration mismatch) and the client snapshot builds it once per day.
// useSyncExternalStore is the sanctioned replacement for a mount effect
// that calls setState (react-hooks/set-state-in-effect).
const EMPTY_CALENDAR: CalEvent[] = [];
let calendarCache: { day: number; events: CalEvent[] } | null = null;
function getCalendarSnapshot(): CalEvent[] {
  const day = Math.floor(Date.now() / 86400000);
  if (!calendarCache || calendarCache.day !== day) {
    calendarCache = { day, events: buildCalendar(Date.now()) };
  }
  return calendarCache.events;
}
const getEmptyCalendar = () => EMPTY_CALENDAR;
const emptySubscribe = () => () => {};

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'high', label: 'High impact only' },
  { key: 'MYR', label: 'MYR' },
  { key: 'USD', label: 'USD' },
  { key: 'CNY', label: 'CNY' },
  { key: 'central', label: 'Central banks' },
  { key: 'data', label: 'Economic data' },
] as const;

type FilterKey = (typeof FILTERS)[number]['key'];

const impactDot: Record<string, string> = {
  high: 'var(--down)',
  med: '#EAB308',
  low: 'var(--faint)',
};

export default function NewsClient({
  items: allItems,
  live,
}: {
  items: NewsItem[];
  live: boolean;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const calendar = useSyncExternalStore(emptySubscribe, getCalendarSnapshot, getEmptyCalendar);

  const items = useMemo(() => {
    switch (filter) {
      case 'all':
        return allItems;
      case 'high':
        return allItems.filter((n) => n.impact === 'high');
      case 'central':
        return allItems.filter((n) => n.cat === 'central');
      case 'data':
        return allItems.filter((n) => n.cat === 'data');
      default:
        return allItems.filter((n) => n.curs.includes(filter));
    }
  }, [filter, allItems]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="mb-5 flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
                filter === f.key
                  ? 'border-transparent bg-highlightbg text-highlightink'
                  : 'border-line text-muted hover:border-linestrong hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {items.map((n, i) => (
            <article
              key={i}
              className="rounded-2xl border border-line bg-surface px-5 py-4 transition hover:border-linestrong"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-wide">
                <span className="text-faint">{n.time}</span>
                <span className="flex items-center gap-1.5" style={{ color: impactDot[n.impact] }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: impactDot[n.impact] }} />
                  {n.impact} impact
                </span>
                <span
                  className="normal-case tracking-normal"
                  style={{ color: n.sentClass === 'up' ? 'var(--up)' : n.sentClass === 'down' ? 'var(--down)' : 'var(--muted)' }}
                >
                  {n.sent}
                </span>
              </div>
              <h3 className="mt-1.5 text-[16px] font-bold leading-snug text-ink">
                {n.link ? (
                  <a href={n.link} target="_blank" rel="noreferrer" className="transition hover:text-muted hover:underline">
                    {n.title}
                  </a>
                ) : (
                  n.title
                )}
              </h3>
              {n.source && (
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-faint">
                  {n.source}
                </div>
              )}
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{n.body}</p>
            </article>
          ))}
          {items.length === 0 && (
            <div className="rounded-2xl border border-dashed border-linestrong bg-surface px-5 py-8 text-center text-[13px] text-faint">
              No stories match this filter yet.
            </div>
          )}
        </div>

        <p className="mt-4 text-[11px] leading-relaxed text-faint">
          {live
            ? 'Live from official central-bank RSS feeds (Federal Reserve, ECB, Bank of England, Bank of Japan), refreshed every ~15 minutes. Impact and category are classified automatically by keyword heuristics; sentiment is not shown for live items.'
            : 'Sample headlines for layout — live RSS feeds were unreachable, so curated samples are shown instead.'}
        </p>
      </div>

      <aside>
        <h2 className="mb-3 text-[16px] font-bold tracking-tight text-ink">Economic calendar</h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          {calendar.map((e, i) => (
            <div
              key={i}
              className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-0"
            >
              <span
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                style={{ background: impactDot[e.impact] }}
              />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold leading-snug text-ink">{e.title}</div>
                <div className="text-[12px] text-faint">
                  {e.when} · {e.detail}
                </div>
              </div>
            </div>
          ))}
          {calendar.length === 0 && (
            <div className="px-4 py-6 text-[13px] text-faint">Loading calendar…</div>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-faint">
          Release patterns are indicative — confirm dates against official BNM,
          DOSM and central-bank schedules. BNM publishes exchange rates daily
          at ~13:00 MYT.
        </p>
      </aside>
    </div>
  );
}

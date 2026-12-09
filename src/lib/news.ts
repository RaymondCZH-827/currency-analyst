// News + economic-calendar data layer.
//
// Phase 2 scope: the UI, filtering and calendar logic are production-shaped,
// but headlines are currently curated sample items (no news-provider API key
// is configured). Wire NewsAPI / Financial Modeling Prep / an RSS reader in
// `fetchNews()` below — keys belong in server env vars only.

export type NewsCategory = 'central' | 'data';
export type Impact = 'high' | 'med' | 'low';

export interface NewsItem {
  time: string;
  impact: Impact;
  cat: NewsCategory;
  curs: string[];
  sent: string;
  sentClass: 'up' | 'down' | '';
  title: string;
  body: string;
  source?: string; // issuing bank / wire
  link?: string;   // original article URL (live items)
  ts?: number;     // epoch ms (live items)
}

export const NEWS_ITEMS: NewsItem[] = [
  {
    time: 'Today', impact: 'high', cat: 'data', curs: ['USD', 'MYR'],
    sent: '▲ Bullish MYR', sentClass: 'up',
    title: 'US inflation cools below forecast; ringgit strengthens as Fed cut bets rise',
    body: 'Headline US CPI undershot expectations, pulling USDMYR lower within minutes as markets priced a sooner Fed easing. The ringgit was among the strongest responders in Asia.',
  },
  {
    time: 'Today', impact: 'high', cat: 'central', curs: ['MYR'],
    sent: '▲ Bullish MYR', sentClass: 'up',
    title: 'Bank Negara holds OPR at 3.00%, sees growth and inflation on track',
    body: 'BNM left the overnight policy rate unchanged as expected, describing the current stance as supportive of growth while keeping an eye on global headwinds. Impact on USDMYR was modest.',
  },
  {
    time: 'Today', impact: 'med', cat: 'data', curs: ['CNY', 'MYR'],
    sent: '▲ Bullish CNY', sentClass: 'up',
    title: 'China factory data beats forecasts, supporting CNYMYR',
    body: 'Industrial output and retail sales topped estimates, firming the yuan against regional currencies including the ringgit ahead of the next PBoC fixing.',
  },
  {
    time: 'Today', impact: 'med', cat: 'central', curs: ['SGD'],
    sent: '● Neutral SGD', sentClass: '',
    title: 'MAS keeps NEER band settings unchanged at policy review',
    body: 'Singapore central bank held its appreciating slope steady, leaving SGDMYR range-bound near the middle of its recent band.',
  },
  {
    time: 'Yesterday', impact: 'med', cat: 'data', curs: ['MYR'],
    sent: '▲ Bullish MYR', sentClass: 'up',
    title: 'Malaysia exports beat expectations as E&E demand recovers',
    body: 'Exports grew faster than forecast on electrical and electronics shipments, reinforcing ringgit support after two soft months.',
  },
  {
    time: 'Yesterday', impact: 'low', cat: 'central', curs: ['JPY'],
    sent: '▼ Bearish JPY', sentClass: 'down',
    title: 'Bank of Japan holds fire; governor repeats data-dependent pledge',
    body: 'The BoJ left policy unchanged and offered little guidance on the next hike, nudging JPYMYR (per 100 yen) slightly lower.',
  },
];

export interface CalEvent {
  when: string;   // display label
  title: string;
  detail: string;
  impact: Impact;
  sortKey: number; // epoch ms
}

// Recurring-release calendar. Dates are computed from each series' usual
// release pattern and are indicative — confirm against official schedules.
export function buildCalendar(nowMs: number): CalEvent[] {
  const events: CalEvent[] = [];
  const MYT = 8 * 3600e3;

  // BNM daily publication: next 13:00 MYT.
  {
    const d = new Date(nowMs + MYT);
    const t = new Date(d);
    t.setUTCHours(13, 0, 0, 0);
    if (t.getTime() <= d.getTime()) t.setUTCDate(t.getUTCDate() + 1);
    events.push({
      when: '13:00 MYT',
      title: 'BNM daily exchange-rate publication',
      detail: 'All MYR pairs refresh · EXR00',
      impact: 'med',
      sortKey: t.getTime() - MYT,
    });
  }

  const monthly = (
    day: number,
    title: string,
    detail: string,
    impact: Impact,
  ) => {
    const d = new Date(nowMs + MYT);
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day, 6, 30, 0)); // 14:30 MYT
    if (t.getTime() - MYT <= nowMs) {
      t.setUTCMonth(t.getUTCMonth() + 1);
    }
    events.push({
      when: t.toISOString().slice(0, 10),
      title,
      detail,
      impact,
      sortKey: t.getTime() - MYT,
    });
  };

  monthly(12, 'US CPI release', 'USD/MYR catalyst · usually mid-month', 'high');
  monthly(5, 'Malaysia trade data', 'Exports (YoY) · DOSM', 'med');
  monthly(18, 'Malaysia industrial production', 'DOSM monthly release', 'med');
  monthly(1, 'China Caixin / official PMI', 'CNY/MYR activity gauge', 'med');

  // Central-bank meetings: next occurrence ~every other month, indicative.
  const meeting = (title: string, detail: string) => {
    const d = new Date(nowMs + MYT);
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 15, 7, 0, 0)); // 15:00 MYT
    if (t.getTime() - MYT <= nowMs) t.setUTCMonth(t.getUTCMonth() + 2);
    events.push({
      when: t.toISOString().slice(0, 10),
      title,
      detail,
      impact: 'high',
      sortKey: t.getTime() - MYT,
    });
  };
  meeting('BNM MPC rate decision', 'OPR currently 3.00% · indicative window');
  meeting('ECB rate decision', 'Indicative window — check ECB calendar');
  meeting('Bank of Japan decision', 'Indicative window — check BoJ calendar');

  return events.sort((a, b) => a.sortKey - b.sortKey).slice(0, 8);
}

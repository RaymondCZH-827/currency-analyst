// Live central-bank news via official RSS feeds (server-only).
// Sources verified 2026-12-09: Federal Reserve, ECB, Bank of England,
// Bank of Japan. No API key required. Items are classified by keyword
// heuristics (impact / category) — sentiment is left neutral rather than
// fabricated. Results cached ~15 minutes.

import { cacheLife, cacheTag } from 'next/cache';
import type { NewsItem } from './news';

interface FeedDef {
  bank: string;
  cur: string;
  url: string;
}

const FEEDS: FeedDef[] = [
  { bank: 'Federal Reserve', cur: 'USD', url: 'https://www.federalreserve.gov/feeds/press_all.xml' },
  { bank: 'European Central Bank', cur: 'EUR', url: 'https://www.ecb.europa.eu/rss/press.xml' },
  { bank: 'Bank of England', cur: 'GBP', url: 'https://www.bankofengland.co.uk/rss/news' },
  { bank: 'Bank of Japan', cur: 'JPY', url: 'https://www.boj.or.jp/en/rss/whatsnew.xml' },
];

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)));

function extract(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  if (!m) return '';
  return decodeEntities(
    m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  );
}

function classify(title: string, desc: string): { impact: NewsItem['impact']; cat: NewsItem['cat'] } {
  const t = `${title} ${desc}`;
  const high = /monetary policy|policy rate|rate decision|interest rate|inflation|CPI|outlook|forecast/i.test(t);
  const data = /inflation|consumer price|GDP|trade|industrial production|retail|employment|jobs/i.test(t)
    && !/decision|statement|minutes/i.test(t);
  return {
    impact: high ? 'high' : /speech|remarks|testimony|interview/i.test(t) ? 'low' : 'med',
    cat: data ? 'data' : 'central',
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Manual MYT (UTC+8, no DST) formatting — build workers may lack ICU tz data.
const fmtWhen = (ts: number) => {
  const d = new Date(ts + 8 * 3600e3);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} MYT`;
};

async function fetchFeed(def: FeedDef): Promise<NewsItem[]> {
  const res = await fetch(def.url, {
    headers: { 'User-Agent': 'CurrencyAnalyst/0.1 (central-bank RSS reader)' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`${def.bank} RSS HTTP ${res.status}`);
  const xml = await res.text();
  const blocks = xml.split('<item>').slice(1);
  const items: NewsItem[] = [];
  for (const block of blocks.slice(0, 6)) {
    const title = extract(block, 'title');
    const link = extract(block, 'link');
    const desc = extract(block, 'description');
    const pub = extract(block, 'pubDate');
    if (!title) continue;
    const ts = pub ? Date.parse(pub) : NaN;
    const { impact, cat } = classify(title, desc);
    items.push({
      time: Number.isNaN(ts) ? def.bank : fmtWhen(ts),
      impact,
      cat,
      curs: [def.cur, 'MYR'],
      sent: `● ${def.bank}`,
      sentClass: '',
      title,
      body: desc ? desc.slice(0, 260) : `${def.bank} press release.`,
      source: def.bank,
      link: link || undefined,
      ts: Number.isNaN(ts) ? 0 : ts,
    });
  }
  return items;
}

async function fetchAllNews(): Promise<NewsItem[]> {
  'use cache';
  cacheTag('live-news');
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  const settled = await Promise.allSettled(FEEDS.map(fetchFeed));
  settled.forEach((s, i) => {
    if (s.status === 'rejected') console.warn('[news feed]', FEEDS[i].bank, String(s.reason));
  });
  const items = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : []));
  items.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  return items.slice(0, 20);
}

export async function getLiveNews(): Promise<{ items: NewsItem[]; live: boolean }> {
  try {
    const items = await fetchAllNews();
    if (items.length < 3) throw new Error('too few live items');
    return { items, live: true };
  } catch (err) {
    console.warn('[news] live RSS unavailable, caller should fall back:', err);
    return { items: [], live: false };
  }
}

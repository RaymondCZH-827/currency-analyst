import { Suspense } from 'react';
import { connection } from 'next/server';
import NewsClient from '@/components/NewsClient';
import { NEWS_ITEMS } from '@/lib/news';
import { getLiveNews } from '@/lib/newsLive';

// Request-time rendering (see app/page.tsx): `connection()` keeps the live
// RSS `use cache` fetch out of the build-time prerender.
export default function NewsPage() {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">
        Major &amp; high-impact news
      </h1>
      <Suspense
        fallback={
          <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
            Loading latest news…
          </p>
        }
      >
        <NewsContent />
      </Suspense>
    </main>
  );
}

async function NewsContent() {
  await connection();
  const { items, live } = await getLiveNews();
  return (
    <>
      <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
        Macroeconomic developments that move exchange rates against the
        ringgit — central-bank decisions and data releases first, filtered by
        currency and theme.
        {live && (
          <span className="ml-2 inline-flex items-center gap-1.5 align-middle">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-up" />
            <span className="text-[11px] font-bold tracking-[0.12em] text-up">LIVE RSS</span>
          </span>
        )}
      </p>
      <NewsClient items={live ? items : NEWS_ITEMS} live={live} />
    </>
  );
}

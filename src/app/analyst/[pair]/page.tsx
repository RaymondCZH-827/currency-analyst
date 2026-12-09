import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { pairByCode } from '@/lib/pairs';
import { getAnalystData } from '@/lib/analystData';
import { getClaudeNarration } from '@/lib/narrateServer';
import AnalystClient from '@/components/AnalystClient';

// No generateStaticParams on purpose: with it, `next build` prerenders every
// pair and executes the BNM `use cache` fetch (16 MB EXR00 download) at build
// time — a slow or unreachable BNM then fails the whole build with
// "A 'use cache' function took too long during prerendering". Instead the
// params promise is awaited inside <Suspense> (runtime data), which gates
// the cached fetch behind the request: the build ships only the static
// shell, data resolves on first request, and the 'hours' cache takes over
// from there (no generateStaticParams => first-request pages are saved and
// reused, per Cache Components ISR).

export default function AnalystPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">
        Analyst workspace
      </h1>
      <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
        Indicators and signals computed from official Bank Negara Malaysia daily
        closes — the same series behind the dashboard spots.
      </p>
      <Suspense
        fallback={
          <div className="py-16 text-center text-faint">Loading analyst data…</div>
        }
      >
        <AnalystContent params={params} />
      </Suspense>
    </main>
  );
}

async function AnalystContent({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  const { pair } = await params;
  const def = pairByCode(pair);
  if (!def) notFound();

  const pairs = await getAnalystData();
  const selected = pairs.find((p) => p.code === def.code);
  const claudeNarration = selected ? await getClaudeNarration(selected) : null;

  return (
    <AnalystClient pairs={pairs} defaultPair={def.code} claudeNarration={claudeNarration} />
  );
}

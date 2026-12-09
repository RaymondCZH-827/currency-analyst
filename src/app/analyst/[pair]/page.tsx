import { notFound } from 'next/navigation';
import { PAIRS, pairByCode } from '@/lib/pairs';
import { getAnalystData } from '@/lib/analystData';
import { getClaudeNarration } from '@/lib/narrateServer';
import AnalystClient from '@/components/AnalystClient';

export function generateStaticParams() {
  return PAIRS.map((p) => ({ pair: p.code }));
}

export default async function AnalystPage({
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
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">
        Analyst workspace
      </h1>
      <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
        Indicators and signals computed from official Bank Negara Malaysia daily
        closes — the same series behind the dashboard spots.
      </p>
      <AnalystClient pairs={pairs} defaultPair={def.code} claudeNarration={claudeNarration} />
    </main>
  );
}

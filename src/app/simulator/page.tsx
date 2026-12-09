import { Suspense } from 'react';
import { connection } from 'next/server';
import { getBNMRates } from '@/lib/bnm';
import Simulator from '@/components/Simulator';

// Request-time rendering (see app/page.tsx): `connection()` keeps the BNM
// `use cache` fetch out of the build-time prerender; it resolves on request
// and is then cached ~1h.
export default function SimulatorPage() {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">P&amp;L simulator</h1>
      <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
        Size a ringgit position against any MYR pair at the latest Bank Negara spot,
        then drag target/stop to see ringgit profit and loss before you ever trade.
      </p>
      <Suspense
        fallback={<div className="py-16 text-center text-faint">Loading latest rates…</div>}
      >
        <SimulatorContent />
      </Suspense>
    </main>
  );
}

async function SimulatorContent() {
  await connection();
  const data = await getBNMRates();
  return <Simulator rates={data.rates} />;
}

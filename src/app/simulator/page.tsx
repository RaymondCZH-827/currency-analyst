import { getBNMRates } from '@/lib/bnm';
import Simulator from '@/components/Simulator';

export default async function SimulatorPage() {
  const data = await getBNMRates();
  return (
    <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">P&amp;L simulator</h1>
      <p className="mb-6 mt-1 max-w-[640px] text-[14px] text-muted">
        Size a ringgit position against any MYR pair at the latest Bank Negara spot,
        then drag target/stop to see ringgit profit and loss before you ever trade.
      </p>
      <Simulator rates={data.rates} />
    </main>
  );
}

'use client';

import { useUiStore } from '@/lib/store';
import type { Rate } from '@/lib/pairs';
import CurrencyConverter from './CurrencyConverter';

/**
 * Home-page converter wrapper: follows the board's selected currency
 * (useUiStore.selectedPair, set by BoardTable / FeaturedChart clicks) so
 * the converter, board and chart always agree. The converter itself has
 * no selector by design — selection lives outside it.
 */
export default function ConverterSection({ rates }: { rates: Rate[] }) {
  const selected = useUiStore((s) => s.selectedPair);
  return <CurrencyConverter rates={rates} code={selected} />;
}

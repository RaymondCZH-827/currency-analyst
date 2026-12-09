import { NextResponse } from 'next/server';
import { getBNMRates } from '@/lib/bnm';

// Server-side BNM sync endpoint. BNM publishes once daily (~13:00 MYT);
// the upstream fetch is cached ~1h (see lib/bnm.ts) and responses carry a
// 1h CDN cache header.

export async function GET() {
  const data = await getBNMRates();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}

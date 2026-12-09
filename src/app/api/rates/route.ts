import { connection, NextResponse } from 'next/server';
import { getRates } from '@/lib/rates';

// Board rates endpoint: daily reference rates (BNM) with the live FX
// mid-market overlay applied to spots (see lib/fx.ts, lib/rates.ts).
// The daily upstream is cached ~1h and the live overlay ~1h; responses
// carry a short CDN cache header so the browser poll stays cheap.

export async function GET() {
  // Opt out of build-time prerendering for this handler: with Cache
  // Components a GET that only touches `use cache` data is prerendered at
  // build, reintroducing the 16 MB daily download to `next build`.
  await connection();
  const data = await getRates();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}

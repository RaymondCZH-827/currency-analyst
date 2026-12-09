// Optional Claude-generated signal narration (server-only).
// Active only when ANTHROPIC_API_KEY is set in the server environment;
// otherwise returns null and the UI uses the labelled template narration.

import { cacheLife, cacheTag } from 'next/cache';
import type { AnalystPairData } from '@/components/AnalystClient';

async function claudeNarrate(code: string, payload: string): Promise<string | null> {
  'use cache';
  cacheTag(`narration-${code}`);
  cacheLife('hours');
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      signal: AbortSignal.timeout(10_000),
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 260,
        system:
          'You write concise, factual market-summary paragraphs from structured indicator data. One paragraph, plain language, no hype, no personalised advice. End with: Educational summary, not financial advice.',
        messages: [
          {
            role: 'user',
            content: `Write a one-paragraph summary of this currency signal from the numbers only:\n${payload}`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const text = j?.content?.[0]?.text;
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function getClaudeNarration(a: AnalystPairData): Promise<string | null> {
  const payload = JSON.stringify({
    pair: a.code,
    spot: a.spot,
    change24hPct: a.chg24,
    rsi14: +a.ind.rsi.toFixed(1),
    macdHistogram: +a.ind.macdHist.toFixed(5),
    sma50: a.ind.sma50,
    support30d: a.ind.support30,
    resistance30d: a.ind.resistance30,
    ruleBasedSignal: a.signal.dir,
    confidencePct: a.signal.confidence,
  });
  return claudeNarrate(a.code, payload);
}

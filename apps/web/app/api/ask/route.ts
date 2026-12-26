import { NextResponse } from 'next/server';

import { proxyAnswerStream, proxyPost } from '@/lib/bff';

// POST /api/ask → proxies to the FastAPI /api/v1/ask (grounded answer, Story 3.5/4.4).
export async function POST(request: Request): Promise<Response> {
  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload.query !== 'string' || payload.query.trim() === '') {
    return NextResponse.json({ detail: 'query is required' }, { status: 400 });
  }
  if (
    process.env.IKIP_STREAM_ANSWERS === 'true' &&
    request.headers.get('accept')?.includes('application/x-ndjson')
  ) {
    const response = await proxyAnswerStream(payload, request.signal);
    if (![404, 405, 406, 501].includes(response.status)) return response;
  }
  const { status, body } = await proxyPost('/api/v1/ask', payload);
  return NextResponse.json(body, { status });
}

import { randomUUID } from 'crypto';

import { NextResponse } from 'next/server';

import { buildAuthorizeUrl } from '@/lib/oidc';
import { setState } from '@/lib/session';

// GET /api/auth/login → start the OIDC code flow.
export async function GET(): Promise<NextResponse> {
  const state = randomUUID();
  let destination: string;
  try {
    destination = await buildAuthorizeUrl(state);
  } catch {
    return NextResponse.json({ detail: 'OIDC discovery unavailable' }, { status: 502 });
  }
  await setState(state);
  return NextResponse.redirect(destination);
}

import { randomUUID } from 'crypto';

import { NextResponse } from 'next/server';

import { buildAuthorizeUrl } from '@/lib/oidc';
import { setState } from '@/lib/session';

// GET /api/auth/login → start the Authentik OIDC code flow.
export async function GET(): Promise<NextResponse> {
  const state = randomUUID();
  await setState(state);
  return NextResponse.redirect(buildAuthorizeUrl(state));
}

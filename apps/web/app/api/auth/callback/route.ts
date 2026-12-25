import { NextResponse } from 'next/server';

import { exchangeCode } from '@/lib/oidc';
import { setSession, takeState } from '@/lib/session';
import { resolvePrincipal, mintBackendToken } from '@/lib/tenant';

const SESSION_TTL = 8 * 3600;

// GET /api/auth/callback?code&state → finish OIDC, mint the per-user backend token, set session.
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = await takeState();

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.json({ detail: 'invalid OIDC state' }, { status: 400 });
  }

  let principal;
  try {
    const claims = await exchangeCode(code);
    principal = resolvePrincipal(claims);
  } catch (e) {
    return NextResponse.json({ detail: `OIDC exchange failed: ${String(e)}` }, { status: 502 });
  }

  if (!principal) {
    // Authenticated with Authentik, but no mapped IKIP tenant for their groups.
    return NextResponse.json(
      { detail: 'no IKIP tenant for your account — ask an admin to grant access' },
      { status: 403 },
    );
  }

  await setSession(mintBackendToken(principal, SESSION_TTL), SESSION_TTL);
  return NextResponse.redirect(new URL('/', url.origin));
}

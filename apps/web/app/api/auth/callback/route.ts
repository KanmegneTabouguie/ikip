import { NextResponse } from 'next/server';

import { signup } from '@/lib/signup';
import { exchangeCode } from '@/lib/oidc';
import { resolveIdentity } from '@/lib/resolver';
import { setSession, takeState } from '@/lib/session';

const SESSION_TTL = 8 * 3600;

// GET /api/auth/callback?code&state → finish OIDC, resolve the user's org via the backend
// (app_user lookup by email), and establish the per-user session.
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expected = await takeState();

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.json({ detail: 'invalid OIDC state' }, { status: 400 });
  }

  let token: string | null;
  try {
    const claims = await exchangeCode(code);
    if (!claims.email)
      return NextResponse.json({ detail: 'no email in identity' }, { status: 400 });
    if (state.startsWith('signup-')) {
      if (!claims.emailVerified || !(await signup('complete', { state, email: claims.email })).ok) {
        return NextResponse.json(
          {
            detail:
              'Registration could not be completed. Verify your work email or contact your administrator.',
          },
          { status: 403 },
        );
      }
    }
    token = await resolveIdentity(claims.email);
  } catch {
    return NextResponse.json({ detail: 'Login could not be completed' }, { status: 502 });
  }

  if (!token) {
    // Authenticated, but no active IKIP membership - an org admin must add them
    // (/admin/users). One user belongs to exactly one organization.
    return NextResponse.json(
      { detail: 'no IKIP organization for your account - ask an admin to add you' },
      { status: 403 },
    );
  }

  await setSession(token, SESSION_TTL);
  return NextResponse.redirect(new URL('/app', url.origin));
}

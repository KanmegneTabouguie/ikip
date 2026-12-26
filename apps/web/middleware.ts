import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Gate the whole app behind an authenticated session. Unauthenticated page navigations are
// redirected to SSO; unauthenticated API calls get a clean 401 (so the client
// can prompt re-login). The OIDC routes + static assets are excluded via the matcher below.
const SESSION_COOKIE = 'ikip_session';

export function middleware(request: NextRequest): NextResponse {
  // The marketing landing at `/` is public (anonymous visitors see the offer + a sign-in CTA).
  if (['/', '/access', '/register'].includes(request.nextUrl.pathname)) return NextResponse.next();

  if (request.cookies.get(SESSION_COOKIE)) return NextResponse.next();

  const { pathname, origin } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ detail: 'authentication required' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/api/auth/login', origin));
}

export const config = {
  // Everything except the auth endpoints and static assets.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth/).*)'],
};

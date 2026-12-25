import { NextResponse } from 'next/server';

import { clearSession } from '@/lib/session';

// GET /api/auth/logout → drop the local session (Authentik SSO session is left intact).
export async function GET(request: Request): Promise<NextResponse> {
  await clearSession();
  return NextResponse.redirect(new URL('/', new URL(request.url).origin));
}

// Session + OIDC-state cookies (httpOnly, server-side only). The session value is the
// per-user backend JWT the BFF forwards; the browser can't read it (httpOnly).

import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'ikip_session';
const STATE_COOKIE = 'ikip_oidc_state';

export async function setSession(token: string, maxAgeSeconds: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export interface SessionPrincipal {
  sub: string;
  tenant_id: string;
  role: string;
}

// Decode the session JWT's claims for UI purposes (nav gating, role chip). No signature
// check needed: it's our own httpOnly cookie, and every API call re-validates at the backend.
export async function getPrincipal(): Promise<SessionPrincipal | null> {
  const token = await getSessionToken();
  const payload = token?.split('.')[1];
  if (!payload) return null;
  try {
    const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
      'utf8',
    );
    const p = JSON.parse(json) as Record<string, unknown>;
    return { sub: String(p.sub), tenant_id: String(p.tenant_id), role: String(p.role) };
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function setState(state: string): Promise<void> {
  (await cookies()).set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600, // 10 min to complete login
  });
}

export async function takeState(): Promise<string | null> {
  const jar = await cookies();
  const v = jar.get(STATE_COOKIE)?.value ?? null;
  jar.delete(STATE_COOKIE);
  return v;
}

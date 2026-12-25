// OIDC (Authentik) - authorization-code flow for the BFF. Server-side only.
// Authentik's authorize/token endpoints are global (not under the app slug); the app is
// identified by client_id. We trust tokens returned from the token endpoint over TLS
// (confidential client, server-to-server), so we read id_token claims without re-verifying
// the RS256 signature - standard for the code flow with a confidential client.

const BASE = process.env.OIDC_BASE_URL ?? 'https://auth.kanmegne.com';
const CLIENT_ID = process.env.OIDC_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.OIDC_CLIENT_SECRET ?? '';
const REDIRECT_URI = process.env.OIDC_REDIRECT_URI ?? '';
const SCOPES = 'openid email profile groups';

export const AUTHORIZE_URL = `${BASE}/application/o/authorize/`;
export const TOKEN_URL = `${BASE}/application/o/token/`;

export interface IdClaims {
  sub: string;
  email?: string;
  name?: string;
  groups?: string[];
}

export function buildAuthorizeUrl(state: string): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    state,
  });
  return `${AUTHORIZE_URL}?${q.toString()}`;
}

function b64urlJson(segment: string): Record<string, unknown> {
  const pad = segment.length % 4 === 0 ? '' : '='.repeat(4 - (segment.length % 4));
  const json = Buffer.from(segment.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString(
    'utf8',
  );
  return JSON.parse(json) as Record<string, unknown>;
}

// Exchange the authorization code for tokens, returning the id_token claims.
export async function exchangeCode(code: string): Promise<IdClaims> {
  const resp = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    }),
    cache: 'no-store',
  });
  if (!resp.ok) {
    throw new Error(`token endpoint ${resp.status}: ${await resp.text()}`);
  }
  const tokens = (await resp.json()) as { id_token?: string };
  const payloadSeg = tokens.id_token?.split('.')[1];
  if (!payloadSeg) throw new Error('no id_token in token response');
  const claims = b64urlJson(payloadSeg);
  return {
    sub: String(claims.sub),
    email: claims.email as string | undefined,
    name: claims.name as string | undefined,
    groups: Array.isArray(claims.groups) ? (claims.groups as string[]) : [],
  };
}

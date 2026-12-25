// Map an Authentik identity → an IKIP backend principal, and mint the HS256 JWT the
// FastAPI backend already accepts (claims: sub=user_id UUID, tenant_id, role, iat, exp).
// Server-side only. No external deps — Node crypto.

import { createHash, createHmac } from 'crypto';

import type { IdClaims } from '@/lib/oidc';

const JWT_SECRET = process.env.IKIP_JWT_SECRET ?? '';
// IKIP_TENANT_MAP: JSON object { "<authentik group name>": { "tenant_id": "<uuid>", "role": "admin" } }
// First matching group (by the user's group list order in the config) wins.
const TENANT_MAP: Record<string, { tenant_id: string; role: string }> = (() => {
  try {
    return JSON.parse(process.env.IKIP_TENANT_MAP ?? '{}');
  } catch {
    return {};
  }
})();
// Stable namespace so one Authentik user always maps to the same backend user_id UUID.
const NS = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

export interface Principal {
  sub: string; // backend user_id (UUID)
  tenant_id: string;
  role: string;
  email?: string;
}

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// RFC 4122 v5 (SHA-1) UUID from the Authentik sub, so user_id is a stable, valid UUID.
function uuidv5(name: string): string {
  const ns = Buffer.from(NS.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1')
    .update(Buffer.concat([ns, Buffer.from(name, 'utf8')]))
    .digest();
  hash[6] = ((hash[6] ?? 0) & 0x0f) | 0x50; // version 5
  hash[8] = ((hash[8] ?? 0) & 0x3f) | 0x80; // variant
  const h = hash.subarray(0, 16).toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

// Resolve the user's tenant+role from their Authentik groups. Returns null if the user
// belongs to no mapped group (→ they have no IKIP tenant → access denied at the BFF).
export function resolvePrincipal(claims: IdClaims): Principal | null {
  const groups = claims.groups ?? [];
  for (const [group, binding] of Object.entries(TENANT_MAP)) {
    if (groups.includes(group)) {
      return {
        sub: uuidv5(claims.sub),
        tenant_id: binding.tenant_id,
        role: binding.role,
        email: claims.email,
      };
    }
  }
  return null;
}

// Mint the backend bearer (HS256) — matches ikip_common.auth.encode_token/decode_token.
export function mintBackendToken(p: Principal, expiresSeconds = 8 * 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = b64url(
    Buffer.from(
      JSON.stringify({
        sub: p.sub,
        tenant_id: p.tenant_id,
        role: p.role,
        iat: now,
        exp: now + expiresSeconds,
      }),
    ),
  );
  const sig = b64url(createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${sig}`;
}

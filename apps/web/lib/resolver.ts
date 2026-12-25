// Identity → tenant resolution. After OIDC login the BFF asks the backend to look the user's
// email up in `app_user` (the per-tenant user store org admins manage) and mint the backend
// token. A shared secret (IKIP_RESOLVE_SECRET) authorizes this trusted BFF→backend call.
// Server-side only.

const API_URL = process.env.IKIP_API_URL ?? 'http://localhost:8000';
const RESOLVE_SECRET = process.env.IKIP_RESOLVE_SECRET ?? '';

// A user belongs to exactly one org, so the backend returns a token or nothing.
export async function resolveIdentity(email: string): Promise<string | null> {
  const resp = await fetch(`${API_URL}/api/v1/auth/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Resolve-Secret': RESOLVE_SECRET },
    body: JSON.stringify({ email }),
    cache: 'no-store',
  });
  if (!resp.ok) throw new Error(`resolve failed ${resp.status}: ${await resp.text()}`);
  const data = (await resp.json()) as { access_token?: string | null };
  return data.access_token ?? null;
}

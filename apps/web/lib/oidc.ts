// Server-only confidential client. Trust the ID token returned directly over TLS.
const ISSUER = process.env.OIDC_ISSUER ?? '';
const CLIENT_ID = process.env.OIDC_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.OIDC_CLIENT_SECRET ?? '';
const REDIRECT_URI = process.env.OIDC_REDIRECT_URI ?? '';
const DISCOVERY_TTL_MS = 5 * 60 * 1000;

interface Endpoints {
  authorization_endpoint: string;
  token_endpoint: string;
}

let cached: { endpoints: Endpoints; expires: number } | undefined;

function httpsUrl(value: unknown): URL {
  if (typeof value !== 'string') throw new Error('Missing OIDC URL');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new Error('Invalid OIDC URL');
  }
  return url;
}

async function discover(): Promise<Endpoints> {
  if (cached && Date.now() < cached.expires) return cached.endpoints;

  const issuer = httpsUrl(ISSUER);
  if (issuer.search) throw new Error('Invalid OIDC issuer');
  issuer.pathname = issuer.pathname.replace(/\/$/, '') + '/.well-known/openid-configuration';
  const response = await fetch(issuer, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`OIDC discovery failed (${response.status})`);
  const metadata = await response.json();
  if (metadata?.issuer !== ISSUER) throw new Error('OIDC issuer mismatch');
  const endpoints = {
    authorization_endpoint: httpsUrl(metadata.authorization_endpoint).href,
    token_endpoint: httpsUrl(metadata.token_endpoint).href,
  };
  cached = { endpoints, expires: Date.now() + DISCOVERY_TTL_MS };
  return endpoints;
}

export interface IdClaims {
  sub: string;
  emailVerified: boolean;
  email?: string;
  name?: string;
}

export async function buildAuthorizeUrl(state: string): Promise<string> {
  const url = new URL((await discover()).authorization_endpoint);
  const params = {
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: 'openid email profile',
    state,
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.href;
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
  const resp = await fetch((await discover()).token_endpoint, {
    redirect: 'error',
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
    emailVerified:
      claims.email_verified === true &&
      claims.iss === ISSUER &&
      claims.aud === CLIENT_ID &&
      typeof claims.exp === 'number' &&
      claims.exp > Date.now() / 1000,
    email: claims.email as string | undefined,
    name: claims.name as string | undefined,
  };
}

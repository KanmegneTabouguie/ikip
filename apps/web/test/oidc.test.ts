// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';

import { resolveIdentity } from '@/lib/resolver';
import { setSession, setState, takeState } from '@/lib/session';

vi.mock('@/lib/session', () => ({ setState: vi.fn(), takeState: vi.fn(), setSession: vi.fn() }));
vi.mock('@/lib/resolver', () => ({ resolveIdentity: vi.fn() }));

const redirect = 'https://web.example/api/auth/callback';
const request = vi.fn();

function configure(issuer: string) {
  vi.stubEnv('OIDC_ISSUER', issuer);
  vi.stubEnv('OIDC_CLIENT_ID', 'client');
  vi.stubEnv('OIDC_CLIENT_SECRET', 'secret');
  vi.stubEnv('OIDC_REDIRECT_URI', redirect);
  vi.stubGlobal('fetch', request);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  vi.resetModules();
});

it.each([
  ['https://id.example/apps/ikip/', 'https://id.example/global/'],
  ['https://id.example/tenant/v2.0', 'https://id.example/tenant/oauth2/v2.0/'],
])('completes login using metadata from %s', async (issuer, base) => {
  configure(issuer);
  const login = await import('@/app/api/auth/login/route');
  const callback = await import('@/app/api/auth/callback/route');
  const email = 'user@example.org';
  const payload = Buffer.from(JSON.stringify({ sub: '123', email })).toString('base64url');
  request
    .mockResolvedValueOnce(
      Response.json({
        issuer,
        authorization_endpoint: base + 'authorize?custom=1',
        token_endpoint: base + 'token',
      }),
    )
    .mockResolvedValueOnce(Response.json({ id_token: `header.${payload}.signature` }));

  const response = await login.GET();
  expect(String(request.mock.calls[0]![0])).toBe(
    issuer.replace(/\/$/, '') + '/.well-known/openid-configuration',
  );
  const url = new URL(response.headers.get('location')!);
  const state = vi.mocked(setState).mock.calls[0]![0];
  expect(url.origin + url.pathname).toBe(base + 'authorize');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    custom: '1',
    state,
    response_type: 'code',
    client_id: 'client',
    redirect_uri: redirect,
    scope: 'openid email profile',
  });

  vi.mocked(takeState).mockResolvedValue(state);
  vi.mocked(resolveIdentity).mockResolvedValue('session');
  const result = await callback.GET(new Request(`${redirect}?state=${state}&code=abc`));
  expect(request).toHaveBeenCalledTimes(2);
  const [endpoint, options] = request.mock.calls[1]!;
  expect(endpoint).toBe(base + 'token');
  expect(options.method).toBe('POST');
  expect(Object.fromEntries(options.body)).toEqual({
    code: 'abc',
    client_id: 'client',
    client_secret: 'secret',
    grant_type: 'authorization_code',
    redirect_uri: redirect,
  });
  expect(resolveIdentity).toHaveBeenCalledWith(email);
  expect(setSession).toHaveBeenCalledWith('session', 28800);
  expect(result.headers.get('location')).toBe('https://web.example/app');
});

it('rejects invalid metadata, retries and refreshes expired endpoints', async () => {
  vi.useFakeTimers();
  const issuer = 'https://id.example';
  configure(issuer);
  const { GET } = await import('@/app/api/auth/login/route');
  const metadata = {
    issuer,
    authorization_endpoint: issuer + '/start',
    token_endpoint: issuer + '/exchange',
  };
  for (const invalid of [
    { issuer: 'https://other.example' },
    { token_endpoint: 'http://id.example' },
    { authorization_endpoint: null },
  ]) {
    request.mockResolvedValueOnce(Response.json({ ...metadata, ...invalid }));
    expect((await GET()).status).toBe(502);
  }
  expect(setState).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(Response.json(metadata));
  expect((await GET()).status).toBe(307);
  vi.advanceTimersByTime(300001);
  request.mockResolvedValueOnce(
    Response.json({ ...metadata, authorization_endpoint: issuer + '/new' }),
  );
  expect((await GET()).headers.get('location')).toContain(issuer + '/new?');
});

it.each([true, false])(
  'gates registration with CAPTCHA and verified email %s',
  async (verified) => {
    const issuer = 'https://id.example';
    configure(issuer);
    for (const [key, value] of Object.entries({
      IKIP_SIGNUP_ENABLED: 'true',
      TURNSTILE_SITE_KEY: 'site',
      TURNSTILE_SECRET: 'private',
      IKIP_RESOLVE_SECRET: 'shared',
      IKIP_API_URL: 'https://api.example',
    }))
      vi.stubEnv(key, value);
    const { POST } = await import('@/app/api/auth/register/route');
    const callback = await import('@/app/api/auth/callback/route');
    const email = 'person@work.org';
    const form = () =>
      new Request('https://web.example/api/auth/register', {
        method: 'POST',
        headers: { origin: 'https://web.example', 'content-length': '100' },
        body: new URLSearchParams({
          email,
          name: 'Test Admin',
          organization: 'Plant',
          'cf-turnstile-response': 'proof',
        }),
      });
    request.mockResolvedValueOnce(Response.json({ success: false }));
    expect((await POST(form())).status).toBe(400);
    expect(setState).not.toHaveBeenCalled();
    request
      .mockResolvedValueOnce(
        Response.json({ success: true, hostname: 'web.example', action: 'register' }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(
        Response.json({
          issuer,
          authorization_endpoint: issuer + '/start',
          token_endpoint: issuer + '/exchange',
        }),
      );
    expect((await POST(form())).status).toBe(303);
    const state = vi.mocked(setState).mock.calls[0]![0];
    expect(state).toMatch(/^signup-/);
    vi.mocked(takeState).mockResolvedValue(state);
    const claims = {
      email,
      email_verified: verified,
      sub: '1',
      aud: 'client',
      exp: Math.floor(Date.now() / 1000) + 300,
      iss: issuer,
    };
    request
      .mockResolvedValueOnce(
        Response.json({
          id_token: 'h.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.s',
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.mocked(resolveIdentity).mockResolvedValue('session');
    const result = await callback.GET(new Request(redirect + '?code=x&state=' + state));
    expect(result.status).toBe(verified ? 307 : 403);
    expect(setSession).toHaveBeenCalledTimes(verified ? 1 : 0);
    expect(resolveIdentity).toHaveBeenCalledTimes(verified ? 1 : 0);
  },
);

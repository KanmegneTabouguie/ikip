import { afterEach, describe, expect, it, vi } from 'vitest';

// Contract test for the BFF -> backend resolver call (lib/resolver.ts): it must POST
// { email } to /api/v1/auth/resolve with the shared-secret header, and surface the token
// (or null) from the response. Env is read at module load, so we stub it before importing.
describe('resolveIdentity (BFF -> backend contract)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function load() {
    vi.stubEnv('IKIP_API_URL', 'https://api.example.com');
    vi.stubEnv('IKIP_RESOLVE_SECRET', 'shh');
    return (await import('@/lib/resolver')).resolveIdentity;
  }

  it('posts email + secret header and returns the token', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ access_token: 'jwt-123', token_type: 'bearer' }), {
          status: 200,
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const resolveIdentity = await load();
    const token = await resolveIdentity('admin@acme.com');

    expect(token).toBe('jwt-123');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.com/api/v1/auth/resolve');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-Resolve-Secret']).toBe('shh');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'admin@acme.com' });
  });

  it('returns null when the backend issues no token (no active org)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ access_token: null }), { status: 200 })),
    );
    const resolveIdentity = await load();
    expect(await resolveIdentity('nobody@example.com')).toBeNull();
  });

  it('throws on a non-OK backend response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('forbidden', { status: 403 })),
    );
    const resolveIdentity = await load();
    await expect(resolveIdentity('x@y.com')).rejects.toThrow(/resolve failed 403/);
  });
});

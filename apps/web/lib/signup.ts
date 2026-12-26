export function signupEnabled() {
  return (
    process.env.IKIP_SIGNUP_ENABLED === 'true' &&
    Boolean(
      process.env.TURNSTILE_SITE_KEY &&
      process.env.TURNSTILE_SECRET &&
      process.env.IKIP_RESOLVE_SECRET &&
      process.env.IKIP_API_URL &&
      process.env.OIDC_REDIRECT_URI,
    )
  );
}

export async function signup(step: 'start' | 'complete', data: Record<string, string>) {
  if (!signupEnabled()) throw new Error('Registration unavailable');
  return fetch(
    process.env.IKIP_API_URL + '/api/v1/auth/signup' + (step === 'complete' ? '/complete' : ''),
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Resolve-Secret': process.env.IKIP_RESOLVE_SECRET!,
      },
      body: JSON.stringify(data),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    },
  );
}

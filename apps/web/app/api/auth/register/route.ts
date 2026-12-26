import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { signupEnabled, signup } from '@/lib/signup';
import { setState } from '@/lib/session';
import { buildAuthorizeUrl } from '@/lib/oidc';

export async function POST(request: Request) {
  const denied = (status = 400) =>
    new Response('Registration could not be completed. Return to registration and try again.', {
      status,
    });
  if (!signupEnabled()) return denied(404);
  const origin = new URL(process.env.OIDC_REDIRECT_URI!);
  if (
    request.headers.get('origin') !== origin.origin ||
    !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
    Number(request.headers.get('content-length') ?? Infinity) > 8192
  )
    return denied();
  const form = await request.formData();
  const field = (key: string) => String(form.get(key) ?? '').trim();
  const token = field('cf-turnstile-response');
  if (!token || token.length > 2048) return denied();
  const address = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  try {
    const challenge = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET!, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!challenge.ok) return denied(503);
    const result = await challenge.json();
    if (
      result.success !== true ||
      result.hostname !== origin.hostname ||
      result.action !== 'register'
    )
      return denied();
    const state = 'signup-' + randomUUID();
    const response = await signup('start', {
      state,
      address,
      email: field('email'),
      organization: field('organization'),
      name: field('name'),
    });
    if (!response.ok) return denied(response.status);
    const destination = await buildAuthorizeUrl(state);
    await setState(state);
    return NextResponse.redirect(destination, 303);
  } catch {
    return denied(503);
  }
}

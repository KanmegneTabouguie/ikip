// BFF (backend-for-frontend) helper - runs ONLY server-side (route handlers).
// Forwards each request to the FastAPI service with the PER-USER bearer token held in the
// httpOnly session cookie (minted at OIDC login from the user's IKIP membership).
// The browser never sees the token; no CORS. IKIP_API_TOKEN is an optional LOCAL-DEV fallback
// only - in prod it is unset, so an unauthenticated request carries no token and the backend 401s.

import { getSessionToken } from '@/lib/session';

const API_URL = process.env.IKIP_API_URL ?? 'http://localhost:8000';

export interface UpstreamResult {
  status: number;
  body: unknown;
}

async function bearer(): Promise<string | null> {
  return (await getSessionToken()) ?? process.env.IKIP_API_TOKEN ?? null;
}

async function authHeaders(json = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  const token = await bearer();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export async function proxyPost(path: string, payload: unknown): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => ({ detail: 'invalid upstream response' }));
  return { status: resp.status, body };
}

export async function proxyPatch(path: string, payload: unknown): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => ({ detail: 'invalid upstream response' }));
  return { status: resp.status, body };
}

export async function proxyPut(path: string, payload?: unknown): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'PUT',
    headers: await authHeaders(),
    body: payload === undefined ? undefined : JSON.stringify(payload),
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => null);
  return { status: resp.status, body };
}

export async function proxyDelete(path: string): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'DELETE',
    headers: await authHeaders(),
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => null);
  return { status: resp.status, body };
}

export async function proxyGet(path: string): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'GET',
    headers: await authHeaders(),
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => ({ detail: 'invalid upstream response' }));
  return { status: resp.status, body };
}

export async function proxyForm(path: string, form: FormData): Promise<UpstreamResult> {
  const resp = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: await authHeaders(false),
    body: form,
    cache: 'no-store',
  });
  const body = await resp.json().catch(() => ({ detail: 'invalid upstream response' }));
  return { status: resp.status, body };
}

export async function proxyAnswerStream(payload: unknown, signal: AbortSignal) {
  const response = await fetch(API_URL + '/api/v1/ask/stream', {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
    signal,
    cache: 'no-store',
  });
  return new Response(response.body, {
    status: response.status,
    headers: {
      'Content-Type': response.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store, no-transform',
    },
  });
}

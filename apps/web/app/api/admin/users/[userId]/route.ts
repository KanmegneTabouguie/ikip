import { NextResponse } from 'next/server';
import { proxyPut } from '@/lib/bff';

export async function PUT(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const payload = await request.json().catch(() => null);
  if (!payload || !/^[a-f0-9-]{36}$/i.test(userId))
    return NextResponse.json({ detail: 'Invalid user update' }, { status: 400 });
  const { status, body } = await proxyPut('/api/v1/admin/users/' + userId, payload);
  return NextResponse.json(body, { status });
}

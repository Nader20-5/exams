import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from './auth';
import { StorageConfigError } from './store';

export async function ensureAdminApi(): Promise<NextResponse | null> {
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: 'غير مصرح. يرجى تسجيل الدخول أولاً.' }, { status: 401 });
  }
  return null;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof StorageConfigError) {
    return NextResponse.json({ error: err.message, code: 'STORAGE_UNCONFIGURED' }, { status: 503 });
  }
  console.error('[API Error]', err);
  return NextResponse.json({ error: 'حدث خطأ غير متوقع في الخادم.' }, { status: 500 });
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

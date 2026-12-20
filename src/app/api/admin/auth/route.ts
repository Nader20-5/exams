import { NextResponse } from 'next/server';
import {
  attachAdminCookie,
  clearAdminCookie,
  getAdminAuthConfig,
  isAdminAuthenticated,
  verifyAdminPassword,
} from '@/lib/auth';
import { handleApiError, readJsonBody } from '@/lib/http';
import { getStorageStatus } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cfg = getAdminAuthConfig();
    const authenticated = await isAdminAuthenticated();
    return NextResponse.json({
      authenticated,
      configured: cfg.configured,
      isDevFallback: cfg.isDevFallback,
      storage: getStorageStatus(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const cfg = getAdminAuthConfig();
    if (!cfg.configured) {
      return NextResponse.json(
        {
          error:
            'لم يتم تعيين كلمة مرور الإدارة بعد. أضف المتغير ADMIN_PASSWORD في إعدادات Vercel ثم أعد النشر.',
        },
        { status: 503 }
      );
    }

    const body = (await readJsonBody(request)) as {
      password?: unknown;
      rememberMe?: unknown;
    } | null;
    const password = typeof body?.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body?.rememberMe);

    if (!password || !verifyAdminPassword(password)) {
      return NextResponse.json({ error: 'كلمة المرور غير صحيحة.' }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true });
    attachAdminCookie(response, request, rememberMe);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  const response = NextResponse.json({ ok: true });
  clearAdminCookie(response, request);
  return response;
}

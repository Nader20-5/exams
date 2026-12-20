import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError } from '@/lib/http';
import { clearSubmissions, getExamById } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const exam = await getExamById(id);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }

    await clearSubmissions(exam.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError } from '@/lib/http';
import { deleteSubmission, getExamById } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; submissionId: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const { id, submissionId } = await context.params;
    const exam = await getExamById(id);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }

    const removed = await deleteSubmission(exam.id, submissionId);
    if (!removed) {
      return NextResponse.json({ error: 'التسليم غير موجود.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

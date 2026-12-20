import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError, readJsonBody } from '@/lib/http';
import { getExamById, saveExam } from '@/lib/store';
import { validateQuestionInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; questionId: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const { id, questionId } = await context.params;
    const exam = await getExamById(id);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }

    const idx = exam.questions.findIndex((q) => q.id === questionId);
    if (idx === -1) {
      return NextResponse.json({ error: 'السؤال غير موجود.' }, { status: 404 });
    }

    const body = await readJsonBody(request);
    const parsed = validateQuestionInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const questions = [...exam.questions];
    questions[idx] = { id: questionId, ...parsed.data };

    const updated = {
      ...exam,
      questions,
      updatedAt: new Date().toISOString(),
    };

    await saveExam(updated);
    return NextResponse.json({ question: questions[idx], exam: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; questionId: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const { id, questionId } = await context.params;
    const exam = await getExamById(id);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }

    const questions = exam.questions.filter((q) => q.id !== questionId);
    if (questions.length === exam.questions.length) {
      return NextResponse.json({ error: 'السؤال غير موجود.' }, { status: 404 });
    }

    const updated = {
      ...exam,
      questions,
      updatedAt: new Date().toISOString(),
    };

    await saveExam(updated);
    return NextResponse.json({ exam: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

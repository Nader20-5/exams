import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError, readJsonBody } from '@/lib/http';
import { getExamById, saveExam } from '@/lib/store';
import type { Question } from '@/lib/types';
import { isQuestionReorderValid, validateQuestionInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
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

    const body = await readJsonBody(request);
    const parsed = validateQuestionInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const question: Question = {
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
    };

    const updated = {
      ...exam,
      questions: [...exam.questions, question],
      updatedAt: new Date().toISOString(),
    };

    await saveExam(updated);
    return NextResponse.json({ question, exam: updated }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  request: Request,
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

    const body = (await readJsonBody(request)) as { questionIds?: unknown } | null;
    const existingIds = exam.questions.map((q) => q.id);
    if (!body || !isQuestionReorderValid(body.questionIds, existingIds)) {
      return NextResponse.json({ error: 'ترتيب الأسئلة غير صالح.' }, { status: 400 });
    }

    const byId = new Map(exam.questions.map((q) => [q.id, q]));
    const reordered = body.questionIds.map((qid) => byId.get(qid)!);
    const updated = {
      ...exam,
      questions: reordered,
      updatedAt: new Date().toISOString(),
    };

    await saveExam(updated);
    return NextResponse.json({ exam: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

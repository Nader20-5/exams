import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError, readJsonBody } from '@/lib/http';
import {
  deleteExamById,
  getExamById,
  getStorageStatus,
  listSubmissions,
  saveExam,
} from '@/lib/store';
import { validateExamMeta } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(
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
    const submissions = await listSubmissions(exam.id);
    return NextResponse.json({
      exam,
      submissions,
      storage: getStorageStatus(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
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

    const body = (await readJsonBody(request)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'بيانات التحديث غير صالحة.' }, { status: 400 });
    }

    const merged = {
      title: body.title ?? exam.title,
      description: body.description ?? exam.description,
      direction: body.direction ?? exam.direction ?? 'rtl',
      durationMinutes: body.durationMinutes ?? exam.durationMinutes,
      isActive: body.isActive ?? exam.isActive,
      showSolutions: body.showSolutions ?? exam.showSolutions,
    };

    const parsed = validateExamMeta(merged);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const updated = {
      ...exam,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };

    await saveExam(updated);
    return NextResponse.json({ exam: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const { id } = await context.params;
    const deleted = await deleteExamById(id);
    if (!deleted) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

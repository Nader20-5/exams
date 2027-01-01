import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { ensureAdminApi, handleApiError, readJsonBody } from '@/lib/http';
import { generateSlug } from '@/lib/math-format';
import { getStorageStatus, listExams, listSubmissions, saveExam } from '@/lib/store';
import type { AdminExamSummary, Exam } from '@/lib/types';
import { validateExamMeta } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const exams = await listExams();
    const summaries: AdminExamSummary[] = await Promise.all(
      exams.map(async (exam) => {
        const subs = await listSubmissions(exam.id);
        const avg =
          subs.length > 0
            ? Math.round(subs.reduce((acc, s) => acc + s.percentage, 0) / subs.length)
            : null;

        const writtenCount = exam.questions.filter((q) => q.type === 'written').length;
        const mcqCount = exam.questions.length - writtenCount;
        return {
          id: exam.id,
          slug: exam.slug,
          title: exam.title,
          description: exam.description,
          direction: exam.direction ?? 'rtl',
          durationMinutes: exam.durationMinutes,
          isActive: exam.isActive,
          showSolutions: exam.showSolutions,
          createdAt: exam.createdAt,
          updatedAt: exam.updatedAt,
          questionCount: exam.questions.length,
          mcqCount,
          writtenCount,
          submissionCount: subs.length,
          averagePercentage: avg,
        };
      })
    );

    return NextResponse.json({
      exams: summaries,
      storage: getStorageStatus(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  const denied = await ensureAdminApi();
  if (denied) return denied;

  try {
    const body = await readJsonBody(request);
    const parsed = validateExamMeta(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const existing = await listExams();
    const usedSlugs = new Set(existing.map((e) => e.slug));
    let slug = generateSlug(parsed.data.title);
    while (usedSlugs.has(slug)) {
      slug = generateSlug(parsed.data.title);
    }

    const now = new Date().toISOString();
    const exam: Exam = {
      id: `exam-${crypto.randomUUID().slice(0, 8)}`,
      slug,
      title: parsed.data.title,
      description: parsed.data.description,
      direction: parsed.data.direction,
      durationMinutes: parsed.data.durationMinutes,
      isActive: parsed.data.isActive,
      showSolutions: parsed.data.showSolutions,
      createdAt: now,
      updatedAt: now,
      questions: [],
    };

    await saveExam(exam);
    return NextResponse.json({ exam }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

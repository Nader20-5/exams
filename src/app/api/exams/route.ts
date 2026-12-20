import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/http';
import { listExams } from '@/lib/store';
import type { PublicExamSummary } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const exams = await listExams();
    const summaries: PublicExamSummary[] = exams
      .filter((exam) => exam.isActive)
      .map((exam) => ({
        id: exam.id,
        slug: exam.slug,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        questionCount: exam.questions.length,
        isActive: exam.isActive,
      }));
    return NextResponse.json({ exams: summaries });
  } catch (err) {
    return handleApiError(err);
  }
}

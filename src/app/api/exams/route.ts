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
      .map((exam) => {
        const writtenCount = exam.questions.filter((q) => q.type === 'written').length;
        const mcqCount = exam.questions.length - writtenCount;
        return {
          id: exam.id,
          slug: exam.slug,
          title: exam.title,
          description: exam.description,
          direction: exam.direction ?? 'rtl',
          durationMinutes: exam.durationMinutes,
          questionCount: exam.questions.length,
          mcqCount,
          writtenCount,
          isActive: exam.isActive,
        };
      });
    return NextResponse.json({ exams: summaries });
  } catch (err) {
    return handleApiError(err);
  }
}

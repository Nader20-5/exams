import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/http';
import { getExamBySlug } from '@/lib/store';
import type { PublicExamDetail } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const exam = await getExamBySlug(slug);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }
    if (!exam.isActive) {
      return NextResponse.json({ error: 'هذا الامتحان غير متاح حالياً.' }, { status: 403 });
    }

    const detail: PublicExamDetail = {
      id: exam.id,
      slug: exam.slug,
      title: exam.title,
      description: exam.description,
      direction: exam.direction ?? 'rtl',
      durationMinutes: exam.durationMinutes,
      isActive: exam.isActive,
      showSolutions: exam.showSolutions,
      questions: exam.questions.map((q) => ({
        id: q.id,
        type: q.type ?? 'mcq',
        ...(q.section ? { section: q.section } : {}),
        ...(q.marks !== undefined ? { marks: q.marks } : {}),
        ...(q.code ? { code: q.code } : {}),
        text: q.text,
        ...(q.type === 'written' ? {} : { options: q.options }),
      })),
    };

    return NextResponse.json({ exam: detail });
  } catch (err) {
    return handleApiError(err);
  }
}

import Link from 'next/link';
import { ExamRunner } from '@/components/ExamRunner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { getExamBySlug } from '@/lib/store';
import type { PublicExamDetail } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ExamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);

  if (!exam || !exam.isActive || exam.questions.length === 0) {
    const title = !exam
      ? 'الامتحان غير موجود'
      : !exam.isActive
        ? 'هذا الامتحان مغلق حالياً'
        : 'لا توجد أسئلة في هذا الامتحان بعد';
    const desc = !exam
      ? 'تأكد من صحة الرابط أو عد للصفحة الرئيسية لاختيار امتحان متاح.'
      : !exam.isActive
        ? 'أغلق المشرف استقبال الإجابات لهذا الامتحان مؤقتاً.'
        : 'لم يُضف المشرف أسئلة لهذا الامتحان بعد.';

    return (
      <div className="min-h-screen">
        <header className="sticky-bar">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-base font-extrabold no-underline" style={{ color: 'var(--pri-ink)' }}>
              منصة الامتحانات
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto max-w-xl px-4 py-16 text-center">
          <div className="surface-card p-8">
            <h1 className="m-0 text-2xl font-extrabold" style={{ color: 'var(--ink)' }}>
              {title}
            </h1>
            <p className="mt-2 mb-6 text-sm" style={{ color: 'var(--mut)' }}>
              {desc}
            </p>
            <Link
              href="/"
              className="btn-pri inline-flex min-h-11 items-center justify-center px-6 text-sm no-underline"
            >
              العودة للامتحانات
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Strip correctIndex and solution so answers never reach the client before submission
  const publicExam: PublicExamDetail = {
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

  return <ExamRunner exam={publicExam} />;
}

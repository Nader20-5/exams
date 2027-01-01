import { ArrowLeft, BookOpen, Clock, ListChecks, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import { toArabicDigits } from '@/lib/math-format';
import { listExams } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const allExams = await listExams();
  const activeExams = allExams.filter((exam) => exam.isActive && exam.questions.length > 0);

  return (
    <div className="min-h-screen">
      <header className="sticky-bar">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold no-underline" style={{ color: 'var(--pri-ink)' }}>
            <span
              className="grid h-9 w-9 place-items-center rounded-xl text-white"
              style={{ background: 'var(--pri)' }}
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <span className="text-lg">منصة الامتحانات</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/admin"
              className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3.5 text-sm no-underline"
            >
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--pri-ink)' }} />
              <span>لوحة التحكم</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 pb-16">
        <section className="hero-banner px-6 py-9 text-center shadow-sm">
          <h1 className="m-0 text-3xl font-black leading-snug sm:text-4xl">
            الامتحانات المتاحة
          </h1>
          <p className="mx-auto mt-2 mb-0 max-w-xl text-base opacity-90 sm:text-lg">
            اختر الامتحان، اكتب اسمك، وابدأ الحل مباشرة. تظهر نتيجتك فور الانتهاء مع تصحيح فوري.
          </p>
        </section>

        <section className="mt-7">
          {activeExams.length === 0 ? (
            <div className="surface-card px-6 py-12 text-center">
              <p className="m-0 text-lg font-bold" style={{ color: 'var(--ink)' }}>
                لا توجد امتحانات متاحة حالياً
              </p>
              <p className="mt-1.5 mb-0 text-sm" style={{ color: 'var(--mut)' }}>
                يمكن للمشرف إضافة وتفعيل الامتحانات من لوحة التحكم.
              </p>
              <div className="mt-5">
                <Link
                  href="/admin"
                  className="btn-pri inline-flex min-h-11 items-center gap-2 px-6 text-sm no-underline"
                >
                  <span>الذهاب إلى لوحة التحكم</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {activeExams.map((exam) => (
                <article
                  key={exam.id}
                  className="surface-card flex flex-col justify-between p-5 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="m-0 text-xl font-extrabold leading-snug" style={{ color: 'var(--ink)' }}>
                        {exam.title}
                      </h2>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                        style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}
                      >
                        متاح
                      </span>
                    </div>
                    {exam.description ? (
                      <p className="mt-2 mb-0 text-sm leading-relaxed" style={{ color: 'var(--mut)' }}>
                        {exam.description}
                      </p>
                    ) : null}

                    <div className="mt-4 flex flex-wrap gap-2">
                      {(() => {
                        const writtenCount = exam.questions.filter((q) => q.type === 'written').length;
                        const mcqCount = exam.questions.length - writtenCount;
                        return (
                          <>
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                              style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                            >
                              <ListChecks className="h-3.5 w-3.5" />
                              {mcqCount > 0 && writtenCount > 0
                                ? `${toArabicDigits(mcqCount)} اختياري + ${toArabicDigits(writtenCount)} مقالي`
                                : writtenCount > 0
                                  ? `${toArabicDigits(writtenCount)} سؤال مقالي`
                                  : `${toArabicDigits(exam.questions.length)} سؤال`}
                            </span>
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                              style={{ background: 'var(--info-bg)', color: 'var(--info-ink)' }}
                            >
                              <Clock className="h-3.5 w-3.5" />
                              {toArabicDigits(exam.durationMinutes)} دقيقة
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="mt-5">
                    <Link
                      href={`/exam/${exam.slug}`}
                      className="btn-pri inline-flex min-h-12 w-full items-center justify-center gap-2 px-5 text-base no-underline"
                    >
                      <span>ابدأ الامتحان</span>
                      <ArrowLeft className="h-4 w-4" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

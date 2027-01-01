'use client';

import { ArrowRight, Check, User, X } from 'lucide-react';
import Link from 'next/link';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmModal } from './ConfirmModal';
import { CodeBlock, MathText } from './MathText';
import { ThemeToggle } from './ThemeToggle';
import {
  formatDurationClock,
  getOptionLetters,
  toArabicDigits,
} from '@/lib/math-format';
import type { PublicExamDetail, PublicQuestion, StudentResultResponse } from '@/lib/types';

type Phase = 'start' | 'exam' | 'result';

interface SavedDraft {
  studentName: string;
  answers: Record<string, number | null>;
  writtenAnswers?: Record<string, string>;
  startedAt: number;
  deadline: number;
}

function unansweredPhrase(count: number): string {
  const ar = toArabicDigits(count);
  if (count === 1) return `لم تُجِب عن سؤال واحد. هل تريد التسليم الآن؟`;
  if (count === 2) return `لم تُجِب عن سؤالين. هل تريد التسليم الآن؟`;
  if (count <= 10) return `لم تُجِب عن ${ar} أسئلة. هل تريد التسليم الآن؟`;
  return `لم تُجِب عن ${ar} سؤالاً. هل تريد التسليم الآن؟`;
}

const QuestionCard = memo(function QuestionCard({
  question,
  index,
  direction,
  letters,
  selectedOption,
  writtenValue,
  onSelectOption,
  onChangeWritten,
}: {
  question: PublicQuestion;
  index: number;
  direction: 'rtl' | 'ltr';
  letters: readonly string[];
  selectedOption: number | null | undefined;
  writtenValue: string;
  onSelectOption: (questionId: string, optionIndex: number) => void;
  onChangeWritten: (questionId: string, value: string) => void;
}) {
  const isWritten = question.type === 'written';
  const isLtr = direction === 'ltr';

  return (
    <article
      id={`q${index}`}
      dir={direction}
      className="surface-card p-4 sm:p-5"
      style={{ scrollMarginTop: 'calc(140px + env(safe-area-inset-top, 0px))' }}
    >
      {question.section || question.marks !== undefined ? (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          {question.section ? (
            <span
              className="rounded-full px-2.5 py-0.5"
              style={{ background: 'var(--sol-bg)', color: 'var(--mut)' }}
            >
              {question.section}
            </span>
          ) : (
            <span />
          )}
          {question.marks !== undefined ? (
            <span style={{ color: 'var(--pri-ink)' }}>
              {isLtr ? `${question.marks} ${question.marks === 1 ? 'mark' : 'marks'}` : `${toArabicDigits(question.marks)} درجة`}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-start gap-3">
        <div
          className="grid h-9 w-9 flex-none place-items-center rounded-full text-sm font-extrabold"
          style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
        >
          {isLtr ? index + 1 : toArabicDigits(index + 1)}
        </div>
        <div className="min-w-0 flex-1 pt-0.5 text-base font-semibold leading-relaxed sm:text-[1.1rem]">
          <MathText text={question.text} />
        </div>
      </div>

      {question.code ? <CodeBlock code={question.code} /> : null}

      {isWritten ? (
        <div className="mt-3.5">
          <textarea
            dir={direction}
            rows={5}
            className="field text-sm leading-relaxed"
            placeholder={isLtr ? 'Write your answer here…' : 'اكتب إجابتك هنا…'}
            value={writtenValue}
            onChange={(e) => onChangeWritten(question.id, e.target.value)}
          />
        </div>
      ) : (
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          {(question.options ?? []).map((opt, optIdx) => {
            const isSel = selectedOption === optIdx;
            return (
              <button
                key={optIdx}
                type="button"
                onClick={() => onSelectOption(question.id, optIdx)}
                className="flex min-h-[50px] items-center gap-2.5 rounded-xl px-3 py-2 text-start text-[1rem] transition-colors"
                style={{
                  border: `1.5px solid ${isSel ? 'var(--pri)' : 'var(--line)'}`,
                  background: isSel ? 'var(--pri-l)' : 'var(--opt-bg)',
                  color: 'var(--ink)',
                }}
              >
                <span
                  className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full text-sm font-extrabold"
                  style={{
                    background: isSel ? 'var(--pri)' : 'var(--lt-bg)',
                    color: isSel ? 'var(--on-pri)' : 'var(--pri-ink)',
                  }}
                >
                  {letters[optIdx]}
                </span>
                <span className="min-w-0 break-words">
                  <MathText text={opt} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </article>
  );
});

export function ExamRunner({ exam }: { exam: PublicExamDetail }) {
  const draftKey = `exam-draft-${exam.id}-v1`;
  const resultKey = `exam-last-result-${exam.id}-v1`;
  const totalSeconds = exam.durationMinutes * 60;
  const direction = exam.direction ?? 'rtl';
  const isLtr = direction === 'ltr';
  const letters = getOptionLetters(direction);

  const mcqCount = useMemo(
    () => exam.questions.filter((q) => q.type !== 'written').length,
    [exam.questions]
  );
  const writtenCount = exam.questions.length - mcqCount;

  const [phase, setPhase] = useState<Phase>('start');
  const [studentName, setStudentName] = useState('');
  const [nameError, setNameError] = useState('');
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [writtenAnswers, setWrittenAnswers] = useState<Record<string, string>>({});
  const [startedAt, setStartedAt] = useState<number>(0);
  const [deadline, setDeadline] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(totalSeconds);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState<StudentResultResponse | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all');
  const [hydrated, setHydrated] = useState(false);

  const submittingRef = useRef(false);
  const answersRef = useRef(answers);
  const writtenAnswersRef = useRef(writtenAnswers);
  const studentNameRef = useRef(studentName);
  const startedAtRef = useRef(startedAt);
  const deadlineRef = useRef(deadline);

  answersRef.current = answers;
  writtenAnswersRef.current = writtenAnswers;
  studentNameRef.current = studentName;
  startedAtRef.current = startedAt;
  deadlineRef.current = deadline;

  const saveDraft = useCallback(
    (draft: SavedDraft) => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(draft));
      } catch {
        // ignore storage errors
      }
    },
    [draftKey]
  );

  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore storage errors
    }
  }, [draftKey]);

  const submitExam = useCallback(
    async (
      autoSubmitted: boolean,
      override?: {
        name: string;
        ans: Record<string, number | null>;
        written?: Record<string, string>;
        start: number;
      }
    ) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitError('');
      setConfirmOpen(false);

      const finalName = (override?.name ?? studentNameRef.current).trim();
      const finalAnswers = override?.ans ?? answersRef.current;
      const finalWritten = override?.written ?? writtenAnswersRef.current;
      const finalStart = override?.start ?? startedAtRef.current;

      try {
        const res = await fetch(`/api/exams/${encodeURIComponent(exam.slug)}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentName: finalName,
            answers: finalAnswers,
            writtenAnswers: finalWritten,
            startedAt: finalStart,
            autoSubmitted,
          }),
        });
        const data = (await res.json()) as { result?: StudentResultResponse; error?: string };
        if (!res.ok || !data.result) {
          throw new Error(data.error || 'تعذر إرسال الإجابات، حاول مرة أخرى.');
        }

        clearDraft();
        setResult(data.result);
        setReviewFilter('all');
        setPhase('result');
        try {
          sessionStorage.setItem(resultKey, JSON.stringify(data.result));
        } catch {
          // ignore
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'حدث خطأ أثناء التسليم.');
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [clearDraft, exam.slug, resultKey]
  );

  // Resume active draft or show last result on reload
  useEffect(() => {
    try {
      const rawDraft = localStorage.getItem(draftKey);
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft) as SavedDraft;
        if (
          parsed &&
          typeof parsed.studentName === 'string' &&
          parsed.studentName.trim().length >= 2 &&
          parsed.answers &&
          typeof parsed.answers === 'object' &&
          Number.isFinite(parsed.startedAt) &&
          Number.isFinite(parsed.deadline)
        ) {
          const restoredWritten =
            parsed.writtenAnswers && typeof parsed.writtenAnswers === 'object'
              ? parsed.writtenAnswers
              : {};
          setStudentName(parsed.studentName);
          setAnswers(parsed.answers);
          setWrittenAnswers(restoredWritten);
          setStartedAt(parsed.startedAt);
          setDeadline(parsed.deadline);
          if (parsed.deadline > Date.now()) {
            setSecondsLeft(Math.ceil((parsed.deadline - Date.now()) / 1000));
            setPhase('exam');
          } else {
            setPhase('exam');
            setSecondsLeft(0);
            void submitExam(true, {
              name: parsed.studentName,
              ans: parsed.answers,
              written: restoredWritten,
              start: parsed.startedAt,
            });
          }
          setHydrated(true);
          return;
        }
      }

      const rawResult = sessionStorage.getItem(resultKey);
      if (rawResult) {
        const savedRes = JSON.parse(rawResult) as StudentResultResponse;
        if (savedRes && savedRes.submissionId) {
          setResult(savedRes);
          setStudentName(savedRes.studentName);
          setPhase('result');
        }
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, [draftKey, resultKey, submitExam]);

  // Timer tick + mobile visibility resume
  useEffect(() => {
    if (phase !== 'exam' || !deadline) return;

    const updateTick = () => {
      const left = Math.ceil((deadlineRef.current - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, left));
      if (left <= 0 && !submittingRef.current && !submitError) {
        void submitExam(true);
      }
    };

    updateTick();
    const id = window.setInterval(updateTick, 250);
    const onVisible = () => {
      if (!document.hidden) updateTick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [phase, deadline, submitExam, submitError]);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = studentName.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) {
      setNameError('من فضلك اكتب اسمك (حرفين على الأقل) قبل بدء الامتحان.');
      return;
    }
    setNameError('');
    setSubmitError('');

    const now = Date.now();
    const nextDeadline = now + totalSeconds * 1000;
    const emptyAnswers: Record<string, number | null> = {};
    const emptyWritten: Record<string, string> = {};
    for (const q of exam.questions) {
      if (q.type === 'written') emptyWritten[q.id] = '';
      else emptyAnswers[q.id] = null;
    }

    setStudentName(cleaned);
    setAnswers(emptyAnswers);
    setWrittenAnswers(emptyWritten);
    setStartedAt(now);
    setDeadline(nextDeadline);
    setSecondsLeft(totalSeconds);
    setResult(null);
    try {
      sessionStorage.removeItem(resultKey);
    } catch {
      // ignore
    }
    saveDraft({
      studentName: cleaned,
      answers: emptyAnswers,
      writtenAnswers: emptyWritten,
      startedAt: now,
      deadline: nextDeadline,
    });
    setPhase('exam');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const selectOption = useCallback(
    (questionId: string, optionIndex: number) => {
      if (submittingRef.current) return;
      setAnswers((prev) => {
        const next = { ...prev, [questionId]: optionIndex };
        saveDraft({
          studentName: studentNameRef.current,
          answers: next,
          writtenAnswers: writtenAnswersRef.current,
          startedAt: startedAtRef.current,
          deadline: deadlineRef.current,
        });
        return next;
      });
    },
    [saveDraft]
  );

  const changeWritten = useCallback(
    (questionId: string, value: string) => {
      if (submittingRef.current) return;
      setWrittenAnswers((prev) => {
        const next = { ...prev, [questionId]: value };
        saveDraft({
          studentName: studentNameRef.current,
          answers: answersRef.current,
          writtenAnswers: next,
          startedAt: startedAtRef.current,
          deadline: deadlineRef.current,
        });
        return next;
      });
    },
    [saveDraft]
  );

  const scrollToCard = (prefix: string, index: number) => {
    const el = document.getElementById(`${prefix}${index}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRetry = () => {
    clearDraft();
    try {
      sessionStorage.removeItem(resultKey);
    } catch {
      // ignore
    }
    setResult(null);
    setAnswers({});
    setWrittenAnswers({});
    setSubmitError('');
    setPhase('start');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const isQuestionAnswered = (q: PublicQuestion) => {
    if (q.type === 'written') return (writtenAnswers[q.id] ?? '').trim().length > 0;
    return answers[q.id] !== null && answers[q.id] !== undefined;
  };

  const answeredCount = exam.questions.filter(isQuestionAnswered).length;
  const unansweredCount = exam.questions.length - answeredCount;
  const lowThreshold = Math.min(300, Math.floor(totalSeconds * 0.2));
  const timerState =
    secondsLeft <= 60 ? 'crit' : secondsLeft <= lowThreshold ? 'low' : 'normal';

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center" style={{ color: 'var(--mut)' }}>
        جاري تحميل الامتحان...
      </div>
    );
  }

  /* ---------- START SCREEN ---------- */
  if (phase === 'start') {
    return (
      <div className="min-h-screen">
        <header className="sticky-bar">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-bold no-underline"
              style={{ color: 'var(--pri-ink)' }}
            >
              <ArrowRight className="h-4 w-4" />
              <span>كل الامتحانات</span>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto max-w-[860px] px-4 py-6 pb-16">
          <div className="hero-banner px-6 py-8 text-center" dir={direction}>
            <h1 className="m-0 text-3xl font-black leading-snug">{exam.title}</h1>
            {exam.description ? (
              <p className="mt-2 mb-0 text-base opacity-92">{exam.description}</p>
            ) : null}
          </div>

          <div className="my-5 grid grid-cols-3 gap-3 max-sm:grid-cols-1">
            <div className="surface-card p-3.5 text-center">
              <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
                {toArabicDigits(exam.questions.length)}
              </b>
              <span className="text-sm" style={{ color: 'var(--mut)' }}>
                سؤالاً
              </span>
            </div>
            <div className="surface-card p-3.5 text-center">
              <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
                {toArabicDigits(exam.durationMinutes)}
              </b>
              <span className="text-sm" style={{ color: 'var(--mut)' }}>
                دقيقة
              </span>
            </div>
            <div className="surface-card p-3.5 text-center">
              <b className="block text-xl font-black leading-8" style={{ color: 'var(--pri-ink)' }}>
                {mcqCount > 0 && writtenCount > 0
                  ? `${toArabicDigits(mcqCount)} + ${toArabicDigits(writtenCount)}`
                  : writtenCount > 0
                    ? 'مقالي'
                    : toArabicDigits(4)}
              </b>
              <span className="text-sm" style={{ color: 'var(--mut)' }}>
                {mcqCount > 0 && writtenCount > 0
                  ? 'اختياري + مقالي'
                  : writtenCount > 0
                    ? 'أسئلة كتابية'
                    : 'اختيارات لكل سؤال'}
              </span>
            </div>
          </div>

          <div className="surface-card px-6 py-4">
            <h3 className="m-0 mb-1.5 text-lg font-extrabold" style={{ color: 'var(--pri-ink)' }}>
              تعليمات
            </h3>
            <ul className="m-0 list-disc space-y-1 ps-5 text-[15px]">
              <li>
                يبدأ العدّاد التنازلي ({toArabicDigits(exam.durationMinutes)} دقيقة) بمجرد الضغط
                على «ابدأ الامتحان».
              </li>
              <li>يمكنك تغيير إجابتك والتنقل بين الأسئلة بحرية قبل التسليم.</li>
              <li>عند انتهاء الوقت يُسلَّم الامتحان تلقائياً بما أجبت عنه.</li>
              <li>
                {exam.showSolutions
                  ? 'بعد التسليم تظهر النتيجة مع الحل أو الإجابة النموذجية لكل سؤال.'
                  : 'بعد التسليم تظهر نتيجتك وتفاصيل الإجابات الصحيحة والخاطئة.'}
              </li>
            </ul>
          </div>

          <form onSubmit={handleStart} className="surface-card mt-5 p-6">
            <label
              htmlFor="student-name"
              className="mb-2 flex items-center gap-2 text-base font-bold"
              style={{ color: 'var(--ink)' }}
            >
              <User className="h-4 w-4" style={{ color: 'var(--pri-ink)' }} />
              <span>اكتب اسمك الكامل قبل البدء</span>
            </label>
            <input
              id="student-name"
              type="text"
              className="field text-base"
              placeholder="مثال: أحمد محمد علي"
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value);
                if (nameError) setNameError('');
              }}
              maxLength={80}
              autoComplete="name"
            />
            {nameError ? (
              <p className="mt-2 mb-0 text-sm font-bold" style={{ color: 'var(--bad-ink)' }}>
                {nameError}
              </p>
            ) : null}

            <div className="mt-5 text-center">
              <button type="submit" className="btn-pri min-h-12 w-full px-8 text-base sm:w-auto">
                ابدأ الامتحان
              </button>
            </div>
          </form>
        </main>
      </div>
    );
  }

  /* ---------- EXAM SCREEN ---------- */
  if (phase === 'exam') {
    const tooManyForWrap = exam.questions.length > 60;
    return (
      <div className="min-h-screen">
        <div className="sticky-bar">
          <div className="mx-auto flex max-w-[860px] items-center justify-between gap-2.5 px-4 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold" style={{ color: 'var(--mut)' }}>
                {studentName}
              </div>
              <div className="whitespace-nowrap text-sm" style={{ color: 'var(--mut)' }}>
                <span className="hidden sm:inline">تمت الإجابة عن </span>
                <b style={{ color: 'var(--pri-ink)' }}>{toArabicDigits(answeredCount)}</b>
                <span className="hidden sm:inline"> من </span>
                <span className="sm:hidden">/</span>
                <b>{toArabicDigits(exam.questions.length)}</b>
              </div>
            </div>

            <div
              className={`min-w-[96px] rounded-xl px-3.5 py-0.5 text-center text-2xl font-extrabold leading-relaxed tabular-nums sm:min-w-[112px] ${
                timerState === 'crit' ? 'timer-crit' : ''
              }`}
              dir="ltr"
              style={{
                background:
                  timerState === 'crit'
                    ? 'var(--bad)'
                    : timerState === 'low'
                      ? 'var(--warn)'
                      : 'var(--pri)',
                color: 'var(--on-pri)',
              }}
            >
              {toArabicDigits(formatDurationClock(secondsLeft))}
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmOpen(true)}
              className="btn-pri min-h-10 px-4 text-sm"
            >
              {submitting ? 'جاري التسليم...' : 'تسليم'}
            </button>
          </div>

          <div
            className={`nav-strip mx-auto flex max-w-[860px] gap-1.5 overflow-x-auto px-4 pb-2 ${
              tooManyForWrap ? '' : 'sm:flex-wrap sm:overflow-visible'
            }`}
          >
            {exam.questions.map((q, idx) => {
              const done = isQuestionAnswered(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => scrollToCard('q', idx)}
                  className="grid h-9 w-9 flex-none place-items-center rounded-[9px] text-sm font-bold"
                  style={{
                    background: done ? 'var(--pri)' : 'var(--card)',
                    border: `1.5px solid ${done ? 'var(--pri)' : 'var(--line)'}`,
                    color: done ? 'var(--on-pri)' : 'var(--mut)',
                  }}
                >
                  {isLtr ? idx + 1 : toArabicDigits(idx + 1)}
                </button>
              );
            })}
          </div>
        </div>

        <main className="mx-auto max-w-[860px] px-4 py-4 pb-20">
          {submitError ? (
            <div
              className="mb-4 rounded-xl px-4 py-3 text-sm font-bold"
              style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}
            >
              {submitError}
              <button
                type="button"
                onClick={() => void submitExam(secondsLeft <= 0)}
                className="btn-danger ms-3 min-h-8 px-3 text-xs"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : null}

          <div className="space-y-4">
            {exam.questions.map((q, idx) => (
              <QuestionCard
                key={q.id}
                question={q}
                index={idx}
                direction={direction}
                letters={letters}
                selectedOption={answers[q.id]}
                writtenValue={writtenAnswers[q.id] ?? ''}
                onSelectOption={selectOption}
                onChangeWritten={changeWritten}
              />
            ))}
          </div>

          <div className="mt-8 mb-12 text-center">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmOpen(true)}
              className="btn-pri min-h-12 px-10 text-base"
            >
              {submitting ? 'جاري التسليم...' : 'تسليم الامتحان'}
            </button>
          </div>
        </main>

        <ConfirmModal
          open={confirmOpen}
          title="تسليم الامتحان؟"
          message={
            unansweredCount > 0
              ? unansweredPhrase(unansweredCount)
              : 'لقد أجبت عن جميع الأسئلة. هل تريد التسليم الآن؟'
          }
          confirmLabel="نعم، سلِّم"
          cancelLabel="متابعة الامتحان"
          loading={submitting}
          onConfirm={() => void submitExam(false)}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    );
  }

  /* ---------- RESULT SCREEN ---------- */
  if (!result) return null;

  const resDir = result.direction ?? direction;
  const resLtr = resDir === 'ltr';
  const resLetters = getOptionLetters(resDir);
  const resMcqTotal = result.mcqTotal ?? result.total;
  const resWrittenTotal = result.writtenTotal ?? 0;
  const resWrittenAnswered = result.writtenAnswered ?? 0;
  const wrongOrSkippedCount = result.wrongCount + result.skippedCount;
  const displayedAnswers =
    reviewFilter === 'wrong'
      ? result.answers.filter((a) => a.status !== 'ok')
      : result.answers;
  const tooManyForWrap = result.answers.length > 60;

  return (
    <div className="min-h-screen">
      <div className="sticky-bar">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-2 px-4 py-2.5">
          <div className="min-w-0">
            <b className="block truncate text-base">{result.examTitle}</b>
            <span className="text-xs" style={{ color: 'var(--mut)' }}>
              {result.studentName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button type="button" onClick={handleRetry} className="btn-ghost min-h-10 px-4 text-sm">
              إعادة الامتحان
            </button>
          </div>
        </div>

        <div
          className={`nav-strip mx-auto flex max-w-[860px] gap-1.5 overflow-x-auto px-4 pb-2 ${
            tooManyForWrap ? '' : 'sm:flex-wrap sm:overflow-visible'
          }`}
        >
          {result.answers.map((ans, idx) => {
            const bg =
              ans.status === 'ok'
                ? 'var(--ok)'
                : ans.status === 'bad'
                  ? 'var(--bad)'
                  : ans.status === 'pending'
                    ? 'var(--pri)'
                    : 'var(--warn)';
            return (
              <button
                key={ans.questionId}
                type="button"
                onClick={() => {
                  setReviewFilter('all');
                  window.setTimeout(() => scrollToCard('r', idx), 30);
                }}
                className="grid h-9 w-9 flex-none place-items-center rounded-[9px] text-sm font-bold text-white"
                style={{ background: bg, border: `1.5px solid ${bg}` }}
              >
                {resLtr ? idx + 1 : toArabicDigits(idx + 1)}
              </button>
            );
          })}
        </div>
      </div>

      <main className="mx-auto max-w-[860px] px-4 py-5 pb-16">
        <div className="surface-card p-6 text-center">
          {resMcqTotal > 0 ? (
            <>
              <div className="text-5xl font-black leading-tight" style={{ color: 'var(--pri-ink)' }}>
                {toArabicDigits(result.score)}{' '}
                <small className="text-xl font-semibold" style={{ color: 'var(--mut)' }}>
                  من {toArabicDigits(resMcqTotal)}
                </small>
              </div>
              <div className="mt-2 text-lg">
                <b>{toArabicDigits(result.percentage)}٪</b> — {result.message}
              </div>
            </>
          ) : (
            <>
              <div className="text-4xl font-black leading-tight" style={{ color: 'var(--pri-ink)' }}>
                {toArabicDigits(resWrittenAnswered)}{' '}
                <small className="text-xl font-semibold" style={{ color: 'var(--mut)' }}>
                  من {toArabicDigits(resWrittenTotal)} سؤال مقالي
                </small>
              </div>
              <div className="mt-2 text-base">{result.message}</div>
            </>
          )}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {resMcqTotal > 0 ? (
              <>
                <span
                  className="rounded-full px-3.5 py-1 text-sm font-bold"
                  style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}
                >
                  صحيحة: {toArabicDigits(result.rightCount)}
                </span>
                <span
                  className="rounded-full px-3.5 py-1 text-sm font-bold"
                  style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}
                >
                  خاطئة: {toArabicDigits(result.wrongCount)}
                </span>
              </>
            ) : null}
            {resWrittenTotal > 0 ? (
              <span
                className="rounded-full px-3.5 py-1 text-sm font-bold"
                style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
              >
                مقالي مجاب: {toArabicDigits(resWrittenAnswered)} / {toArabicDigits(resWrittenTotal)}
              </span>
            ) : null}
            <span
              className="rounded-full px-3.5 py-1 text-sm font-bold"
              style={{ background: 'var(--warn-bg)', color: 'var(--warn-ink)' }}
            >
              متروكة: {toArabicDigits(result.skippedCount)}
            </span>
            <span
              className="rounded-full px-3.5 py-1 text-sm font-bold"
              style={{ background: 'var(--info-bg)', color: 'var(--info-ink)' }}
            >
              الزمن المستغرق: {toArabicDigits(formatDurationClock(result.usedSeconds))}
            </span>
          </div>
          {result.autoSubmitted ? (
            <p className="mt-3 mb-0 text-sm font-bold" style={{ color: 'var(--bad-ink)' }}>
              انتهى الوقت وتم التسليم تلقائياً.
            </p>
          ) : null}
          <p className="mt-3 mb-0 text-xs" style={{ color: 'var(--mut)' }}>
            تم حفظ نتيجتك بنجاح وإرسالها إلى لوحة التحكم.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setReviewFilter('all')}
              className={`${reviewFilter === 'all' ? 'btn-pri' : 'btn-subtle'} min-h-9 px-4 text-sm`}
            >
              كل الأسئلة ({toArabicDigits(result.answers.length)})
            </button>
            {resMcqTotal > 0 ? (
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`${reviewFilter === 'wrong' ? 'btn-pri' : 'btn-subtle'} min-h-9 px-4 text-sm`}
              >
                الغلط والمتروك ({toArabicDigits(wrongOrSkippedCount)})
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {displayedAnswers.length === 0 ? (
            <div className="surface-card p-8 text-center">
              <p className="m-0 text-lg font-extrabold" style={{ color: 'var(--ok-ink)' }}>
                أحسنت! لا توجد إجابات خاطئة أو متروكة 🎉
              </p>
            </div>
          ) : (
            displayedAnswers.map((ans) => {
              const originalIndex = result.answers.findIndex((x) => x.questionId === ans.questionId);
              const isWritten = ans.type === 'written';
              const verdictColor =
                ans.status === 'ok'
                  ? 'var(--ok-ink)'
                  : ans.status === 'bad'
                    ? 'var(--bad-ink)'
                    : ans.status === 'pending'
                      ? 'var(--pri-ink)'
                      : 'var(--warn-ink)';
              const borderColor =
                ans.status === 'ok'
                  ? 'var(--ok)'
                  : ans.status === 'bad'
                    ? 'var(--bad)'
                    : ans.status === 'pending'
                      ? 'var(--pri)'
                      : 'var(--warn)';
              const verdictText = isWritten
                ? ans.status === 'pending'
                  ? resLtr
                    ? 'Answer submitted (compare with model answer)'
                    : 'تم إرسال الإجابة — قارنها بالإجابة النموذجية'
                  : resLtr
                    ? 'Not answered'
                    : 'لم تتم الإجابة'
                : ans.status === 'ok'
                  ? resLtr
                    ? 'Correct ✓'
                    : 'إجابة صحيحة ✓'
                  : ans.status === 'bad'
                    ? resLtr
                      ? `Wrong ✗ — Correct: ${resLetters[ans.correctIndex ?? 0]}`
                      : `إجابة خاطئة ✗ — الصحيحة: ${resLetters[ans.correctIndex ?? 0]}`
                    : resLtr
                      ? `Unanswered — Correct: ${resLetters[ans.correctIndex ?? 0]}`
                      : `لم تتم الإجابة — الصحيحة: ${resLetters[ans.correctIndex ?? 0]}`;

              return (
                <article
                  key={ans.questionId}
                  id={`r${originalIndex}`}
                  dir={resDir}
                  className="surface-card p-4 sm:p-5"
                  style={{ scrollMarginTop: 'calc(140px + env(safe-area-inset-top, 0px))' }}
                >
                  {ans.section ? (
                    <div className="mb-2 text-xs font-bold" style={{ color: 'var(--mut)' }}>
                      {ans.section}
                    </div>
                  ) : null}

                  <div className="flex items-start gap-3">
                    <div
                      className="grid h-9 w-9 flex-none place-items-center rounded-full text-sm font-extrabold"
                      style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                    >
                      {resLtr ? originalIndex + 1 : toArabicDigits(originalIndex + 1)}
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5 text-base font-semibold leading-relaxed sm:text-[1.08rem]">
                      <MathText text={ans.questionText} />
                    </div>
                  </div>

                  {ans.code ? <CodeBlock code={ans.code} /> : null}

                  {isWritten ? (
                    <div
                      className="mt-3 rounded-xl px-3.5 py-2.5 text-sm"
                      style={{ background: 'var(--opt-bg)', border: '1px solid var(--line)' }}
                    >
                      <div className="mb-1 text-xs font-extrabold" style={{ color: 'var(--mut)' }}>
                        {resLtr ? 'Your answer:' : 'إجابتك:'}
                      </div>
                      <div className="whitespace-pre-wrap leading-relaxed">
                        {ans.writtenAnswer || (resLtr ? '— (No answer)' : '— (لم تتم الإجابة)')}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                      {(ans.options ?? []).map((opt, optIdx) => {
                        const isRight = optIdx === ans.correctIndex;
                        const isWrongChoice = !isRight && optIdx === ans.selectedIndex;
                        return (
                          <div
                            key={optIdx}
                            className="flex min-h-[50px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-[1rem]"
                            style={{
                              border: `1.5px solid ${
                                isRight ? 'var(--ok)' : isWrongChoice ? 'var(--bad)' : 'var(--line)'
                              }`,
                              background: isRight
                                ? 'var(--ok-bg)'
                                : isWrongChoice
                                  ? 'var(--bad-bg)'
                                  : 'var(--opt-bg)',
                            }}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full text-sm font-extrabold"
                                style={{
                                  background: isRight
                                    ? 'var(--ok)'
                                    : isWrongChoice
                                      ? 'var(--bad)'
                                      : 'var(--lt-bg)',
                                  color: isRight || isWrongChoice ? '#fff' : 'var(--pri-ink)',
                                }}
                              >
                                {resLetters[optIdx]}
                              </span>
                              <span className="min-w-0 break-words">
                                <MathText text={opt} />
                              </span>
                            </div>
                            {isRight ? (
                              <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--ok-ink)' }} />
                            ) : isWrongChoice ? (
                              <X className="h-4 w-4 shrink-0" style={{ color: 'var(--bad-ink)' }} />
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className="mt-3.5 rounded-xl px-3.5 py-2.5 text-[15px]"
                    style={{
                      background: 'var(--sol-bg)',
                      borderInlineStart: `4px solid ${borderColor}`,
                    }}
                  >
                    <div className="font-extrabold" style={{ color: verdictColor }}>
                      {verdictText}
                    </div>
                    {result.showSolutions && ans.solution ? (
                      <div className="mt-1.5">
                        <span className="me-1.5 font-extrabold">
                          {isWritten
                            ? resLtr
                              ? 'Model answer:'
                              : 'الإجابة النموذجية:'
                            : resLtr
                              ? 'Explanation:'
                              : 'الحل:'}
                        </span>
                        <MathText text={ans.solution} />
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={handleRetry} className="btn-pri min-h-12 px-8 text-base">
            إعادة الامتحان
          </button>
          <Link
            href="/"
            className="btn-ghost inline-flex min-h-12 items-center justify-center px-8 text-base no-underline"
          >
            الصفحة الرئيسية
          </Link>
        </div>
      </main>
    </div>
  );
}

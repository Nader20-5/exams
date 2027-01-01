import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { handleApiError, readJsonBody } from '@/lib/http';
import { resultMessage } from '@/lib/math-format';
import { addSubmission, getExamBySlug } from '@/lib/store';
import type { AnswerDetail, AnswerStatus, StudentResultResponse, Submission } from '@/lib/types';
import { validateSubmissionInput } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const exam = await getExamBySlug(slug);
    if (!exam) {
      return NextResponse.json({ error: 'الامتحان غير موجود.' }, { status: 404 });
    }
    if (!exam.isActive) {
      return NextResponse.json({ error: 'هذا الامتحان مغلق حالياً ولا يقبل تسليمات جديدة.' }, { status: 403 });
    }
    if (exam.questions.length === 0) {
      return NextResponse.json({ error: 'لا توجد أسئلة في هذا الامتحان بعد.' }, { status: 400 });
    }

    const body = await readJsonBody(request);
    const parsed = validateSubmissionInput(
      body,
      exam.questions.map((q) => q.id)
    );
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { studentName, answersByQuestionId, writtenByQuestionId, startedAt, autoSubmitted } =
      parsed.data;
    const nowMs = Date.now();
    const maxSeconds = exam.durationMinutes * 60;
    const usedSeconds = startedAt
      ? Math.max(0, Math.min(maxSeconds, Math.round((nowMs - startedAt) / 1000)))
      : 0;

    let rightCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;
    let mcqTotal = 0;
    let writtenTotal = 0;
    let writtenAnswered = 0;

    const answers: AnswerDetail[] = exam.questions.map((q) => {
      if (q.type === 'written') {
        writtenTotal += 1;
        const written = (writtenByQuestionId[q.id] ?? '').trim();
        let status: AnswerStatus;
        if (written.length > 0) {
          writtenAnswered += 1;
          status = 'pending';
        } else {
          skippedCount += 1;
          status = 'skip';
        }
        return {
          questionId: q.id,
          type: 'written',
          ...(q.section ? { section: q.section } : {}),
          ...(q.marks !== undefined ? { marks: q.marks } : {}),
          ...(q.code ? { code: q.code } : {}),
          questionText: q.text,
          selectedIndex: null,
          writtenAnswer: written || null,
          status,
          solution: q.solution,
        };
      }

      mcqTotal += 1;
      const selected = answersByQuestionId[q.id] ?? null;
      const status: AnswerStatus =
        selected === null ? 'skip' : selected === q.correctIndex ? 'ok' : 'bad';
      if (status === 'ok') rightCount += 1;
      else if (status === 'bad') wrongCount += 1;
      else skippedCount += 1;

      return {
        questionId: q.id,
        type: 'mcq',
        ...(q.section ? { section: q.section } : {}),
        ...(q.marks !== undefined ? { marks: q.marks } : {}),
        ...(q.code ? { code: q.code } : {}),
        questionText: q.text,
        options: q.options,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        status,
        solution: q.solution,
      };
    });

    const percentage =
      mcqTotal > 0
        ? Math.round((rightCount / mcqTotal) * 100)
        : writtenTotal > 0
          ? Math.round((writtenAnswered / writtenTotal) * 100)
          : 0;
    const submittedAt = new Date(nowMs).toISOString();

    const submission: Submission = {
      id: `sub-${crypto.randomUUID()}`,
      examId: exam.id,
      studentName,
      score: rightCount,
      total: mcqTotal,
      percentage,
      mcqTotal,
      writtenTotal,
      writtenAnswered,
      rightCount,
      wrongCount,
      skippedCount,
      usedSeconds,
      autoSubmitted,
      submittedAt,
      answers,
    };

    await addSubmission(submission);

    const msg =
      mcqTotal > 0
        ? resultMessage(percentage)
        : writtenAnswered === writtenTotal
          ? 'تم تسليم جميع الإجابات المقالية بنجاح! راجع الإجابات النموذجية بالأسفل.'
          : 'تم تسليم إجاباتك! راجع الإجابات النموذجية بالأسفل.';

    const response: StudentResultResponse = {
      submissionId: submission.id,
      examTitle: exam.title,
      direction: exam.direction ?? 'rtl',
      studentName: submission.studentName,
      score: submission.score,
      total: submission.total,
      percentage: submission.percentage,
      mcqTotal,
      writtenTotal,
      writtenAnswered,
      rightCount: submission.rightCount,
      wrongCount: submission.wrongCount,
      skippedCount: submission.skippedCount,
      usedSeconds: submission.usedSeconds,
      autoSubmitted: submission.autoSubmitted,
      showSolutions: exam.showSolutions,
      submittedAt: submission.submittedAt,
      message: msg,
      answers: answers.map((a) => ({
        questionId: a.questionId,
        type: a.type,
        ...(a.section ? { section: a.section } : {}),
        ...(a.marks !== undefined ? { marks: a.marks } : {}),
        ...(a.code ? { code: a.code } : {}),
        questionText: a.questionText,
        ...(a.options ? { options: a.options } : {}),
        selectedIndex: a.selectedIndex,
        ...(a.correctIndex !== undefined ? { correctIndex: a.correctIndex } : {}),
        ...(a.writtenAnswer !== undefined ? { writtenAnswer: a.writtenAnswer } : {}),
        status: a.status,
        solution: exam.showSolutions ? a.solution : undefined,
      })),
    };

    return NextResponse.json({ result: response });
  } catch (err) {
    return handleApiError(err);
  }
}

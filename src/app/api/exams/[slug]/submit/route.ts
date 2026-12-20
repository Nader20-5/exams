import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { handleApiError, readJsonBody } from '@/lib/http';
import { resultMessage } from '@/lib/math-format';
import { addSubmission, getExamBySlug } from '@/lib/store';
import type { AnswerDetail, StudentResultResponse, Submission } from '@/lib/types';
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

    const { studentName, answersByQuestionId, startedAt, autoSubmitted } = parsed.data;
    const nowMs = Date.now();
    const maxSeconds = exam.durationMinutes * 60;
    const usedSeconds = startedAt
      ? Math.max(0, Math.min(maxSeconds, Math.round((nowMs - startedAt) / 1000)))
      : 0;

    let rightCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    const answers: AnswerDetail[] = exam.questions.map((q) => {
      const selected = answersByQuestionId[q.id] ?? null;
      const status = selected === null ? 'skip' : selected === q.correctIndex ? 'ok' : 'bad';
      if (status === 'ok') rightCount += 1;
      else if (status === 'bad') wrongCount += 1;
      else skippedCount += 1;

      return {
        questionId: q.id,
        questionText: q.text,
        options: q.options,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        status,
        solution: q.solution,
      };
    });

    const total = exam.questions.length;
    const percentage = Math.round((rightCount / total) * 100);
    const submittedAt = new Date(nowMs).toISOString();

    const submission: Submission = {
      id: `sub-${crypto.randomUUID()}`,
      examId: exam.id,
      studentName,
      score: rightCount,
      total,
      percentage,
      rightCount,
      wrongCount,
      skippedCount,
      usedSeconds,
      autoSubmitted,
      submittedAt,
      answers,
    };

    await addSubmission(submission);

    const response: StudentResultResponse = {
      submissionId: submission.id,
      examTitle: exam.title,
      studentName: submission.studentName,
      score: submission.score,
      total: submission.total,
      percentage: submission.percentage,
      rightCount: submission.rightCount,
      wrongCount: submission.wrongCount,
      skippedCount: submission.skippedCount,
      usedSeconds: submission.usedSeconds,
      autoSubmitted: submission.autoSubmitted,
      showSolutions: exam.showSolutions,
      submittedAt: submission.submittedAt,
      message: resultMessage(percentage),
      answers: answers.map((a) => ({
        questionId: a.questionId,
        questionText: a.questionText,
        options: a.options,
        selectedIndex: a.selectedIndex,
        correctIndex: a.correctIndex,
        status: a.status,
        solution: exam.showSolutions ? a.solution : undefined,
      })),
    };

    return NextResponse.json({ result: response });
  } catch (err) {
    return handleApiError(err);
  }
}

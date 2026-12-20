import type { OptionIndex, Question } from './types';

export interface ValidationErrorResult {
  ok: false;
  error: string;
}

export type ValidationResult<T> = { ok: true; data: T } | ValidationErrorResult;

export function validateExamMeta(raw: unknown): ValidationResult<{
  title: string;
  description: string;
  durationMinutes: number;
  isActive: boolean;
  showSolutions: boolean;
}> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'بيانات الامتحان غير صالحة.' };
  }
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const description = typeof obj.description === 'string' ? obj.description.trim() : '';
  const durationMinutes = Number(obj.durationMinutes);
  const isActive = obj.isActive === undefined ? true : Boolean(obj.isActive);
  const showSolutions = obj.showSolutions === undefined ? true : Boolean(obj.showSolutions);

  if (title.length < 2 || title.length > 120) {
    return { ok: false, error: 'عنوان الامتحان يجب أن يكون بين حرفين و١٢٠ حرفاً.' };
  }
  if (description.length > 400) {
    return { ok: false, error: 'وصف الامتحان طويل جداً (الحد الأقصى ٤٠٠ حرف).' };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 240) {
    return { ok: false, error: 'مدة الامتحان يجب أن تكون عدداً صحيحاً بين ١ و ٢٤٠ دقيقة.' };
  }

  return {
    ok: true,
    data: { title, description, durationMinutes, isActive, showSolutions },
  };
}

export function validateQuestionInput(raw: unknown): ValidationResult<Omit<Question, 'id'>> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'بيانات السؤال غير صالحة.' };
  }
  const obj = raw as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text.trim() : '';
  const solution = typeof obj.solution === 'string' ? obj.solution.trim() : '';
  const optionsRaw = Array.isArray(obj.options) ? obj.options : [];
  const correctIndex = Number(obj.correctIndex);

  if (text.length < 2 || text.length > 1500) {
    return { ok: false, error: 'نص السؤال مطلوب (الحد الأقصى ١٥٠٠ حرف).' };
  }
  if (optionsRaw.length !== 4) {
    return { ok: false, error: 'يجب إدخال ٤ اختيارات بالضبط لكل سؤال.' };
  }
  const options = optionsRaw.map((opt) => (typeof opt === 'string' ? opt.trim() : ''));
  if (options.some((opt) => opt.length === 0 || opt.length > 500)) {
    return { ok: false, error: 'جميع الاختيارات الأربعة يجب أن تكون مكتوبة وغير فارغة.' };
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return { ok: false, error: 'يرجى تحديد الإجابة الصحيحة من الاختيارات الأربعة.' };
  }
  if (solution.length > 2000) {
    return { ok: false, error: 'نص الحل المختصر طويل جداً.' };
  }

  return {
    ok: true,
    data: {
      text,
      options: options as [string, string, string, string],
      correctIndex: correctIndex as OptionIndex,
      solution,
    },
  };
}

export function validateSubmissionInput(
  raw: unknown,
  questionIds: string[]
): ValidationResult<{
  studentName: string;
  answersByQuestionId: Record<string, number | null>;
  startedAt: number | null;
  autoSubmitted: boolean;
}> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'بيانات التسليم غير صالحة.' };
  }
  const obj = raw as Record<string, unknown>;
  const studentName =
    typeof obj.studentName === 'string' ? obj.studentName.replace(/\s+/g, ' ').trim() : '';
  if (studentName.length < 2 || studentName.length > 80) {
    return { ok: false, error: 'يرجى كتابة اسمك بشكل صحيح (حرفين على الأقل).' };
  }

  const allowed = new Set(questionIds);
  const answersByQuestionId: Record<string, number | null> = {};
  for (const qid of questionIds) {
    answersByQuestionId[qid] = null;
  }

  if (obj.answers && typeof obj.answers === 'object' && !Array.isArray(obj.answers)) {
    for (const [qid, val] of Object.entries(obj.answers as Record<string, unknown>)) {
      if (!allowed.has(qid)) continue;
      if (val === null || val === undefined) {
        answersByQuestionId[qid] = null;
      } else if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 3) {
        answersByQuestionId[qid] = val;
      }
    }
  }

  const startedAtRaw = Number(obj.startedAt);
  const startedAt = Number.isFinite(startedAtRaw) && startedAtRaw > 0 ? startedAtRaw : null;
  const autoSubmitted = Boolean(obj.autoSubmitted);

  return {
    ok: true,
    data: { studentName, answersByQuestionId, startedAt, autoSubmitted },
  };
}

export function isQuestionReorderValid(ids: unknown, existingIds: string[]): ids is string[] {
  if (!Array.isArray(ids) || ids.length !== existingIds.length) return false;
  const expected = new Set(existingIds);
  const seen = new Set<string>();
  for (const id of ids) {
    if (typeof id !== 'string' || !expected.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

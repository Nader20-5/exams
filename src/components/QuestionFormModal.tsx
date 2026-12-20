'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MathText } from './MathText';
import { ARABIC_LETTERS } from '@/lib/math-format';
import type { OptionIndex, Question } from '@/lib/types';

type ActiveField = 'text' | 'opt0' | 'opt1' | 'opt2' | 'opt3' | 'solution';

const MATH_SNIPPETS: Array<{
  label: string;
  template: string;
  wrap?: (selected: string) => string;
  title: string;
}> = [
  {
    label: 'كسر',
    template: '[[fr:١|٢]]',
    wrap: (sel) => `[[fr:${sel}|]]`,
    title: 'إدراج كسر بسط ومقام',
  },
  {
    label: 'عدد كسري',
    template: '[[mx:٢|١|٢]]',
    title: 'إدراج عدد صحيح وبجانبه كسر',
  },
  {
    label: '√ جذر',
    template: '[[rt:س]]',
    wrap: (sel) => `[[rt:${sel}]]`,
    title: 'إدراج جذر تربيعي',
  },
  {
    label: '∛ جذر نوني',
    template: '[[nrt:٣|س]]',
    wrap: (sel) => `[[nrt:٣|${sel}]]`,
    title: 'إدراج جذر تكعيبي أو نوني',
  },
  {
    label: 'س² أس',
    template: '[[sup:٢]]',
    wrap: (sel) => `[[sup:${sel}]]`,
    title: 'إدراج أس علوي',
  },
  {
    label: '± / سالب',
    template: '[[ng:−٥]]',
    wrap: (sel) => `[[ng:${sel}]]`,
    title: 'إدراج عدد سالب أو ± باتجاه صحيح',
  },
];

const QUICK_SYMBOLS = ['±', '−', '×', '÷', '≠', '≤', '≥', '٪', '⟸', '←', '٫'];

export function QuestionFormModal({
  open,
  initialQuestion,
  saving,
  error,
  onSave,
  onClose,
}: {
  open: boolean;
  initialQuestion: Question | null;
  saving: boolean;
  error: string;
  onSave: (payload: Omit<Question, 'id'>) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState<OptionIndex>(0);
  const [solution, setSolution] = useState('');
  const [localError, setLocalError] = useState('');
  const [activeField, setActiveField] = useState<ActiveField>('text');

  const refs = useRef<Partial<Record<ActiveField, HTMLInputElement | HTMLTextAreaElement | null>>>(
    {}
  );

  useEffect(() => {
    if (!open) return;
    setLocalError('');
    setActiveField('text');
    if (initialQuestion) {
      setText(initialQuestion.text);
      setOptions([...initialQuestion.options] as [string, string, string, string]);
      setCorrectIndex(initialQuestion.correctIndex);
      setSolution(initialQuestion.solution);
    } else {
      setText('');
      setOptions(['', '', '', '']);
      setCorrectIndex(0);
      setSolution('');
    }
  }, [open, initialQuestion]);

  if (!open) return null;

  const getFieldValue = (field: ActiveField): string => {
    if (field === 'text') return text;
    if (field === 'solution') return solution;
    const idx = Number(field.replace('opt', ''));
    return options[idx] ?? '';
  };

  const setFieldValue = (field: ActiveField, value: string) => {
    if (field === 'text') setText(value);
    else if (field === 'solution') setSolution(value);
    else {
      const idx = Number(field.replace('opt', ''));
      setOptions((prev) => {
        const next = [...prev] as [string, string, string, string];
        next[idx] = value;
        return next;
      });
    }
  };

  const insertAtCursor = (snippet: string, wrap?: (selected: string) => string) => {
    const field = activeField;
    const el = refs.current[field];
    const current = getFieldValue(field);

    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const selected = current.slice(start, end);
    const insertion = selected && wrap ? wrap(selected) : snippet;

    const next = current.slice(0, start) + insertion + current.slice(end);
    setFieldValue(field, next);

    window.requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = text.trim();
    const cleanOptions = options.map((o) => o.trim()) as [string, string, string, string];
    if (cleanText.length < 2) {
      setLocalError('يرجى كتابة نص السؤال.');
      return;
    }
    if (cleanOptions.some((o) => o.length === 0)) {
      setLocalError('يرجى تعبئة جميع الاختيارات الأربعة.');
      return;
    }
    setLocalError('');
    onSave({
      text: cleanText,
      options: cleanOptions,
      correctIndex,
      solution: solution.trim(),
    });
  };

  const displayError = localError || error;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-5"
      style={{ background: 'var(--overlay)' }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 shadow-2xl sm:p-6"
        style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="m-0 text-xl font-black">
            {initialQuestion ? 'تعديل السؤال' : 'إضافة سؤال جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-subtle grid h-9 w-9 place-items-center"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Math Helper Toolbar */}
        <div
          className="mb-4 rounded-xl p-3"
          style={{ background: 'var(--sol-bg)', border: '1px solid var(--line)' }}
        >
          <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold" style={{ color: 'var(--mut)' }}>
            <span>أدوات كتابة المعادلات (اضغط داخل أي خانة ثم اختر الرمز)</span>
            <span className="rounded-md px-2 py-0.5" style={{ background: 'var(--card)', color: 'var(--pri-ink)' }}>
              {activeField === 'text'
                ? 'نص السؤال'
                : activeField === 'solution'
                  ? 'الحل'
                  : `اختيار ${ARABIC_LETTERS[Number(activeField.replace('opt', ''))]}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MATH_SNIPPETS.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertAtCursor(item.template, item.wrap)}
                className="btn-subtle min-h-8 rounded-lg px-2.5 text-xs font-bold"
                style={{ color: 'var(--pri-ink)' }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertAtCursor(sym)}
                className="btn-subtle grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-bold"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Question text */}
          <div>
            <label htmlFor="q-text" className="mb-1.5 block text-sm font-bold">
              نص السؤال
            </label>
            <textarea
              id="q-text"
              ref={(el) => {
                refs.current.text = el;
              }}
              onFocus={() => setActiveField('text')}
              rows={3}
              className="field text-base"
              placeholder="مثال: إذا كان [[fr:س|٥]] = ٣ فإن س = .........."
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
            />
            {text.trim() ? (
              <div
                className="mt-2 rounded-xl px-3.5 py-2 text-base font-semibold"
                style={{ background: 'var(--opt-bg)', border: '1px dashed var(--line)' }}
              >
                <span className="me-2 text-xs font-bold" style={{ color: 'var(--mut)' }}>
                  معاينة:
                </span>
                <MathText text={text} />
              </div>
            ) : null}
          </div>

          {/* 4 Options */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-bold">
              <span>الاختيارات الأربعة</span>
              <span className="text-xs font-semibold" style={{ color: 'var(--ok-ink)' }}>
                اضغط على الدائرة بجانب الإجابة الصحيحة
              </span>
            </div>
            <div className="space-y-2.5">
              {([0, 1, 2, 3] as OptionIndex[]).map((idx) => {
                const fieldKey = `opt${idx}` as ActiveField;
                const isCorrect = correctIndex === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl p-2.5"
                    style={{
                      border: `1.5px solid ${isCorrect ? 'var(--ok)' : 'var(--line)'}`,
                      background: isCorrect ? 'var(--ok-bg)' : 'var(--opt-bg)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCorrectIndex(idx)}
                        title={isCorrect ? 'هذه هي الإجابة الصحيحة' : 'تعيين كإجابة صحيحة'}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold"
                        style={{
                          background: isCorrect ? 'var(--ok)' : 'var(--lt-bg)',
                          color: isCorrect ? '#fff' : 'var(--pri-ink)',
                        }}
                      >
                        {ARABIC_LETTERS[idx]}
                      </button>
                      <input
                        type="text"
                        ref={(el) => {
                          refs.current[fieldKey] = el;
                        }}
                        onFocus={() => setActiveField(fieldKey)}
                        className="field min-h-10 py-2 text-sm"
                        style={{ background: 'var(--card)' }}
                        placeholder={`اكتب الاختيار ${ARABIC_LETTERS[idx]}`}
                        value={options[idx]}
                        onChange={(e) => setFieldValue(fieldKey, e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setCorrectIndex(idx)}
                        className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                        style={{
                          background: isCorrect ? 'var(--ok)' : 'var(--card)',
                          color: isCorrect ? '#fff' : 'var(--mut)',
                          border: `1px solid ${isCorrect ? 'var(--ok)' : 'var(--line)'}`,
                        }}
                      >
                        {isCorrect ? 'صحيحة ✓' : 'تحديد كصح'}
                      </button>
                    </div>
                    {options[idx].includes('[[') ? (
                      <div className="mt-1.5 ps-10 text-sm">
                        <span className="me-1.5 text-xs" style={{ color: 'var(--mut)' }}>
                          معاينة:
                        </span>
                        <MathText text={options[idx]} />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Solution */}
          <div>
            <label htmlFor="q-solution" className="mb-1.5 block text-sm font-bold">
              الحل المختصر (اختياري — يظهر للطالب بعد التسليم وفي صفحة النتائج)
            </label>
            <textarea
              id="q-solution"
              ref={(el) => {
                refs.current.solution = el;
              }}
              onFocus={() => setActiveField('solution')}
              rows={2}
              className="field text-sm"
              placeholder="مثال: بضرب الطرفين في ٥ نحصل على س = ١٥"
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
            />
            {solution.trim() && solution.includes('[[') ? (
              <div
                className="mt-2 rounded-xl px-3 py-1.5 text-sm"
                style={{ background: 'var(--opt-bg)', border: '1px dashed var(--line)' }}
              >
                <span className="me-2 text-xs font-bold" style={{ color: 'var(--mut)' }}>
                  معاينة:
                </span>
                <MathText text={solution} />
              </div>
            ) : null}
          </div>

          {displayError ? (
            <p className="m-0 text-sm font-bold" style={{ color: 'var(--bad-ink)' }}>
              {displayError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-subtle min-h-11 px-5 text-sm">
              إلغاء
            </button>
            <button type="submit" disabled={saving} className="btn-pri min-h-11 px-6 text-sm">
              {saving ? 'جاري الحفظ...' : initialQuestion ? 'حفظ التعديل' : 'إضافة السؤال'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

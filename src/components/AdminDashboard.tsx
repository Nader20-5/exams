'use client';

import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  ListChecks,
  Lock,
  LogOut,
  Plus,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmModal } from './ConfirmModal';
import { StorageBanner } from './StorageBanner';
import { ThemeToggle } from './ThemeToggle';
import { toArabicDigits } from '@/lib/math-format';
import type { AdminExamSummary, StorageStatus } from '@/lib/types';

export function AdminDashboard({
  initialAuthenticated,
  authConfigured,
  isDevFallback,
  initialStorage,
}: {
  initialAuthenticated: boolean;
  authConfigured: boolean;
  isDevFallback: boolean;
  initialStorage: StorageStatus;
}) {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [exams, setExams] = useState<AdminExamSummary[]>([]);
  const [storage, setStorage] = useState<StorageStatus>(initialStorage);
  const [loadingExams, setLoadingExams] = useState(initialAuthenticated);
  const [loadError, setLoadError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDirection, setNewDirection] = useState<'rtl' | 'ltr'>('rtl');
  const [newDuration, setNewDuration] = useState('30');
  const [newActive, setNewActive] = useState(true);
  const [newShowSolutions, setNewShowSolutions] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminExamSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchExams = useCallback(async () => {
    setLoadingExams(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/exams', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = (await res.json()) as {
        exams?: AdminExamSummary[];
        storage?: StorageStatus;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تحميل الامتحانات.');
      }
      setExams(data.exams ?? []);
      if (data.storage) setStorage(data.storage);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setLoadingExams(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) {
      void fetchExams();
    }
  }, [authenticated, fetchExams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, rememberMe }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'كلمة المرور غير صحيحة.');
      }
      setPassword('');
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
    setExams([]);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      const res = await fetch('/api/admin/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          direction: newDirection,
          durationMinutes: Number(newDuration),
          isActive: newActive,
          showSolutions: newShowSolutions,
        }),
      });
      const data = (await res.json()) as { exam?: { id: string }; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر إنشاء الامتحان.');
      }
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewDirection('rtl');
      setNewDuration('30');
      setNewActive(true);
      setNewShowSolutions(true);
      router.push(`/admin/exams/${data.exam.id}?tab=questions`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyLink = async (exam: AdminExamSummary) => {
    const url = `${window.location.origin}/exam/${exam.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(exam.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === exam.id ? null : prev)), 2000);
    } catch {
      window.prompt('انسخ رابط الامتحان:', url);
    }
  };

  const handleDeleteExam = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/exams/${deleteTarget.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حذف الامتحان.');
      }
      setExams((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر حذف الامتحان.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  /* ---------- LOGIN VIEW ---------- */
  if (!authenticated) {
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

        <main className="mx-auto max-w-md px-4 py-14">
          <div className="surface-card p-6 sm:p-8">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl" style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}>
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="m-0 text-center text-2xl font-black">لوحة تحكم المشرف</h1>
            <p className="mt-1.5 mb-6 text-center text-sm" style={{ color: 'var(--mut)' }}>
              سجّل دخولك لإضافة الامتحانات والأسئلة ومراجعة نتائج الطلاب
            </p>

            {!authConfigured ? (
              <div
                className="mb-4 rounded-xl px-4 py-3 text-sm leading-relaxed"
                style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}
              >
                لم يتم ضبط كلمة مرور الإدارة بعد. أضف المتغير <code>ADMIN_PASSWORD</code> في إعدادات
                Vercel ثم أعد النشر (Redeploy).
              </div>
            ) : null}

            {isDevFallback ? (
              <div
                className="mb-4 rounded-xl px-4 py-2.5 text-xs leading-relaxed"
                style={{ background: 'var(--info-bg)', color: 'var(--info-ink)' }}
              >
                وضع التطوير المحلي: كلمة المرور الافتراضية هي <b dir="ltr">admin123</b> (غيّرها عبر{' '}
                <code dir="ltr">ADMIN_PASSWORD</code> عند الرفع على Vercel).
              </div>
            ) : null}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-password" className="mb-1.5 block text-sm font-bold">
                  كلمة المرور
                </label>
                <input
                  id="admin-password"
                  type="password"
                  className="field"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!authConfigured || loggingIn}
                  required
                  autoComplete="current-password"
                />
              </div>

              <label
                htmlFor="remember-me"
                className="flex cursor-pointer items-start gap-2.5 select-none text-sm"
              >
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={!authConfigured || loggingIn}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--pri)]"
                />
                <span>
                  <span className="block font-bold" style={{ color: 'var(--ink)' }}>
                    تذكرني على هذا الجهاز
                  </span>
                  <span className="block text-xs" style={{ color: 'var(--mut)' }}>
                    يبقى تسجيل الدخول محفوظاً لمدة ٩٠ يوماً حتى بعد إغلاق المتصفح
                  </span>
                </span>
              </label>

              {authError ? (
                <p className="m-0 text-sm font-bold" style={{ color: 'var(--bad-ink)' }}>
                  {authError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!authConfigured || loggingIn}
                className="btn-pri min-h-12 w-full text-base"
              >
                {loggingIn ? 'جاري الدخول...' : 'دخول'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  /* ---------- DASHBOARD VIEW ---------- */
  const totalQuestions = exams.reduce((acc, e) => acc + e.questionCount, 0);
  const totalSubmissions = exams.reduce((acc, e) => acc + e.submissionCount, 0);
  const examsWithAvg = exams.filter((e) => e.averagePercentage !== null);
  const globalAvg =
    examsWithAvg.length > 0
      ? Math.round(
          examsWithAvg.reduce((acc, e) => acc + (e.averagePercentage ?? 0), 0) /
            examsWithAvg.length
        )
      : null;

  return (
    <div className="min-h-screen">
      <header className="sticky-bar">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span
              className="grid h-9 w-9 place-items-center rounded-xl text-white"
              style={{ background: 'var(--pri)' }}
            >
              <Settings2 className="h-5 w-5" />
            </span>
            <div>
              <b className="block text-base leading-tight">لوحة التحكم</b>
              <span className="text-xs" style={{ color: 'var(--mut)' }}>
                إدارة الامتحانات والنتائج
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3 text-sm no-underline"
            >
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">صفحة الطلاب</span>
            </Link>
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3 text-sm"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 pb-16">
        <StorageBanner storage={storage} />

        {/* Summary stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="surface-card p-4 text-center">
            <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
              {toArabicDigits(exams.length)}
            </b>
            <span className="text-xs font-semibold" style={{ color: 'var(--mut)' }}>
              عدد الامتحانات
            </span>
          </div>
          <div className="surface-card p-4 text-center">
            <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
              {toArabicDigits(totalQuestions)}
            </b>
            <span className="text-xs font-semibold" style={{ color: 'var(--mut)' }}>
              إجمالي الأسئلة
            </span>
          </div>
          <div className="surface-card p-4 text-center">
            <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
              {toArabicDigits(totalSubmissions)}
            </b>
            <span className="text-xs font-semibold" style={{ color: 'var(--mut)' }}>
              إجمالي التسليمات
            </span>
          </div>
          <div className="surface-card p-4 text-center">
            <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
              {globalAvg === null ? '—' : `${toArabicDigits(globalAvg)}٪`}
            </b>
            <span className="text-xs font-semibold" style={{ color: 'var(--mut)' }}>
              متوسط الدرجات
            </span>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-2xl font-black">الامتحانات</h1>
          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setCreateOpen(true);
            }}
            className="btn-pri inline-flex min-h-11 items-center gap-2 px-5 text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>إنشاء امتحان جديد</span>
          </button>
        </div>

        {loadError ? (
          <div
            className="mb-4 rounded-xl px-4 py-3 text-sm font-bold"
            style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}
          >
            {loadError}
          </div>
        ) : null}

        {loadingExams ? (
          <div className="surface-card p-10 text-center text-sm" style={{ color: 'var(--mut)' }}>
            جاري تحميل الامتحانات...
          </div>
        ) : exams.length === 0 ? (
          <div className="surface-card p-10 text-center">
            <p className="m-0 text-lg font-bold">لا توجد امتحانات بعد</p>
            <p className="mt-1 mb-5 text-sm" style={{ color: 'var(--mut)' }}>
              ابدأ بإنشاء أول امتحان وأضف له الأسئلة والمدة الزمنية.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="btn-pri inline-flex min-h-11 items-center gap-2 px-6 text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>إنشاء امتحان</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {exams.map((exam) => (
              <article key={exam.id} className="surface-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="m-0 text-lg font-extrabold leading-snug">{exam.title}</h2>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                      style={{
                        background: exam.isActive ? 'var(--ok-bg)' : 'var(--warn-bg)',
                        color: exam.isActive ? 'var(--ok-ink)' : 'var(--warn-ink)',
                      }}
                    >
                      {exam.isActive ? 'مفتوح' : 'مقفول'}
                    </span>
                  </div>
                  {exam.description ? (
                    <p className="mt-1.5 mb-0 text-sm" style={{ color: 'var(--mut)' }}>
                      {exam.description}
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                      style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      {toArabicDigits(exam.questionCount)} سؤال
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                      style={{ background: 'var(--info-bg)', color: 'var(--info-ink)' }}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {toArabicDigits(exam.durationMinutes)} دقيقة
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                      style={{ background: 'var(--sol-bg)', color: 'var(--ink)' }}
                    >
                      <Users className="h-3.5 w-3.5" />
                      {toArabicDigits(exam.submissionCount)} تسليم
                    </span>
                    {exam.averagePercentage !== null ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                        style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}
                      >
                        المتوسط: {toArabicDigits(exam.averagePercentage)}٪
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/exams/${exam.id}`}
                    className="btn-pri inline-flex min-h-10 flex-1 items-center justify-center px-4 text-sm no-underline"
                  >
                    إدارة الأسئلة والنتائج
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(exam)}
                    title="نسخ رابط الطالب"
                    className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3 text-xs"
                  >
                    {copiedId === exam.id ? (
                      <>
                        <Check className="h-4 w-4" style={{ color: 'var(--ok-ink)' }} />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>الرابط</span>
                      </>
                    )}
                  </button>
                  <Link
                    href={`/exam/${exam.slug}`}
                    target="_blank"
                    title="معاينة الامتحان"
                    className="btn-subtle inline-flex h-10 w-10 items-center justify-center no-underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(exam)}
                    title="حذف الامتحان"
                    className="btn-danger inline-flex h-10 w-10 items-center justify-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Create Exam Modal */}
      {createOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          style={{ background: 'var(--overlay)' }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-2xl p-6 shadow-2xl"
            style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="m-0 text-xl font-black">إنشاء امتحان جديد</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn-subtle grid h-9 w-9 place-items-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label htmlFor="exam-title" className="mb-1.5 block text-sm font-bold">
                  عنوان الامتحان
                </label>
                <input
                  id="exam-title"
                  type="text"
                  className="field"
                  placeholder="مثال: امتحان الجبر — الوحدة الثانية"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                  maxLength={120}
                />
              </div>

              <div>
                <label htmlFor="exam-desc" className="mb-1.5 block text-sm font-bold">
                  وصف مختصر (اختياري)
                </label>
                <input
                  id="exam-desc"
                  type="text"
                  className="field"
                  placeholder="مثال: اختر الإجابة الصحيحة من بين الاختيارات الأربعة"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  maxLength={400}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="exam-duration" className="mb-1.5 block text-sm font-bold">
                    المدة الزمنية (بالدقائق)
                  </label>
                  <input
                    id="exam-duration"
                    type="number"
                    min={1}
                    max={360}
                    className="field"
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="exam-dir" className="mb-1.5 block text-sm font-bold">
                    اتجاه الأسئلة
                  </label>
                  <select
                    id="exam-dir"
                    className="field"
                    value={newDirection}
                    onChange={(e) => setNewDirection(e.target.value as 'rtl' | 'ltr')}
                  >
                    <option value="rtl">عربي (من اليمين لليسار)</option>
                    <option value="ltr">إنجليزي (من اليسار لليمين)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-sm">
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={newActive}
                    onChange={(e) => setNewActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pri)]"
                  />
                  <span>مفتوح للطلاب مباشرة</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={newShowSolutions}
                    onChange={(e) => setNewShowSolutions(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pri)]"
                  />
                  <span>إظهار الحل المختصر للطالب بعد التسليم</span>
                </label>
              </div>

              {createError ? (
                <p className="m-0 text-sm font-bold" style={{ color: 'var(--bad-ink)' }}>
                  {createError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="btn-subtle min-h-11 px-5 text-sm"
                >
                  إلغاء
                </button>
                <button type="submit" disabled={creating} className="btn-pri min-h-11 px-6 text-sm">
                  {creating ? 'جاري الإنشاء...' : 'إنشاء وإضافة الأسئلة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={deleteTarget !== null}
        title="حذف الامتحان؟"
        message={
          deleteTarget
            ? `سيتم حذف «${deleteTarget.title}» وجميع الأسئلة والتسليمات المرتبطة به (${toArabicDigits(deleteTarget.submissionCount)} تسليم) نهائياً.`
            : ''
        }
        confirmLabel="نعم، احذف"
        danger
        loading={deleting}
        onConfirm={() => void handleDeleteExam()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

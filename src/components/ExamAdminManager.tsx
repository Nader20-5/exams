'use client';

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmModal } from './ConfirmModal';
import { CodeBlock, MathText } from './MathText';
import { QuestionFormModal } from './QuestionFormModal';
import { StorageBanner } from './StorageBanner';
import { ThemeToggle } from './ThemeToggle';
import {
  csvCell,
  formatArabicDateTime,
  formatDurationClock,
  getOptionLetters,
  toArabicDigits,
} from '@/lib/math-format';
import type { Exam, ExamDirection, Question, StorageStatus, Submission } from '@/lib/types';

type TabId = 'results' | 'questions' | 'settings';
type SortMode = 'newest' | 'highest' | 'lowest' | 'name';
type FilterMode = 'all' | 'hasErrors' | 'perfect';

export function ExamAdminManager({
  examId,
  initialTab,
}: {
  examId: string;
  initialTab: TabId;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>(initialTab);
  const [exam, setExam] = useState<Exam | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Results filters
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [detailFilter, setDetailFilter] = useState<'wrong' | 'all'>('wrong');
  const [deleteSubTarget, setDeleteSubTarget] = useState<Submission | null>(null);
  const [clearSubsOpen, setClearSubsOpen] = useState(false);
  const [deleteExamOpen, setDeleteExamOpen] = useState(false);

  // Question modal state
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<Question | null>(null);
  const [savingQ, setSavingQ] = useState(false);
  const [qError, setQError] = useState('');
  const [deleteQTarget, setDeleteQTarget] = useState<Question | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Settings form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [direction, setDirection] = useState<ExamDirection>('rtl');
  const [durationMinutes, setDurationMinutes] = useState('35');
  const [isActive, setIsActive] = useState(true);
  const [showSolutions, setShowSolutions] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/exams/${examId}`, { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/admin');
        return;
      }
      const data = (await res.json()) as {
        exam?: Exam;
        submissions?: Submission[];
        storage?: StorageStatus;
        error?: string;
      };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر تحميل بيانات الامتحان.');
      }
      setExam(data.exam);
      setSubmissions(data.submissions ?? []);
      if (data.storage) setStorage(data.storage);

      setTitle(data.exam.title);
      setDescription(data.exam.description);
      setDirection(data.exam.direction ?? 'rtl');
      setDurationMinutes(String(data.exam.durationMinutes));
      setIsActive(data.exam.isActive);
      setShowSolutions(data.exam.showSolutions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setLoading(false);
    }
  }, [examId, router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredSubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = submissions.filter((s) => {
      if (q && !s.studentName.toLowerCase().includes(q)) return false;
      if (filterMode === 'hasErrors' && s.wrongCount + s.skippedCount === 0) return false;
      if (filterMode === 'perfect' && s.wrongCount + s.skippedCount > 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'highest') return b.percentage - a.percentage || a.usedSeconds - b.usedSeconds;
      if (sortBy === 'lowest') return a.percentage - b.percentage;
      if (sortBy === 'name') return a.studentName.localeCompare(b.studentName, 'ar');
      return b.submittedAt.localeCompare(a.submittedAt);
    });
  }, [submissions, search, sortBy, filterMode]);

  const stats = useMemo(() => {
    if (submissions.length === 0) return null;
    const avg = Math.round(submissions.reduce((acc, s) => acc + s.percentage, 0) / submissions.length);
    const highest = Math.max(...submissions.map((s) => s.percentage));
    const lowest = Math.min(...submissions.map((s) => s.percentage));
    return { count: submissions.length, avg, highest, lowest };
  }, [submissions]);

  const handleCopyLink = async () => {
    if (!exam) return;
    const url = `${window.location.origin}/exam/${exam.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('انسخ رابط الامتحان:', url);
    }
  };

  const handleExportCsv = () => {
    if (!exam || submissions.length === 0) return;
    const headers = [
      'اسم الطالب',
      'الدرجة',
      'الإجمالي',
      'النسبة %',
      'صحيحة',
      'خاطئة',
      'متروكة',
      'أرقام الأسئلة الخاطئة/المتروكة',
      'الوقت المستغرق',
      'تسليم تلقائي',
      'تاريخ التسليم',
    ];
    const rows = filteredSubs.map((s) => {
      const wrongNums = s.answers
        .map((a, idx) => (a.status !== 'ok' ? idx + 1 : null))
        .filter((n): n is number => n !== null)
        .join(' - ');
      return [
        csvCell(s.studentName),
        csvCell(s.score),
        csvCell(s.total),
        csvCell(s.percentage),
        csvCell(s.rightCount),
        csvCell(s.wrongCount),
        csvCell(s.skippedCount),
        csvCell(wrongNums || 'لا يوجد'),
        csvCell(formatDurationClock(s.usedSeconds)),
        csvCell(s.autoSubmitted ? 'نعم' : 'لا'),
        csvCell(formatArabicDateTime(s.submittedAt)),
      ].join(',');
    });
    const csv = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${exam.slug}-results.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveQuestion = async (payload: Omit<Question, 'id'>) => {
    if (!exam) return;
    setSavingQ(true);
    setQError('');
    try {
      const url = editingQ
        ? `/api/admin/exams/${exam.id}/questions/${editingQ.id}`
        : `/api/admin/exams/${exam.id}/questions`;
      const res = await fetch(url, {
        method: editingQ ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { exam?: Exam; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر حفظ السؤال.');
      }
      setExam(data.exam);
      setQModalOpen(false);
      setEditingQ(null);
    } catch (err) {
      setQError(err instanceof Error ? err.message : 'تعذر حفظ السؤال.');
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!exam || !deleteQTarget) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/questions/${deleteQTarget.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { exam?: Exam; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر حذف السؤال.');
      }
      setExam(data.exam);
      setDeleteQTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
      setDeleteQTarget(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveQuestion = async (index: number, direction: -1 | 1) => {
    if (!exam) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= exam.questions.length) return;
    const ids = exam.questions.map((q) => q.id);
    [ids[index], ids[targetIndex]] = [ids[targetIndex], ids[index]];
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/questions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionIds: ids }),
      });
      const data = (await res.json()) as { exam?: Exam; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر إعادة ترتيب الأسئلة.');
      }
      setExam(data.exam);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setSavingSettings(true);
    setSettingsMsg('');
    setError('');
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          direction,
          durationMinutes: Number(durationMinutes),
          isActive,
          showSolutions,
        }),
      });
      const data = (await res.json()) as { exam?: Exam; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'تعذر حفظ الإعدادات.');
      }
      setExam(data.exam);
      setSettingsMsg('تم حفظ الإعدادات بنجاح ✓');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteSubmission = async () => {
    if (!exam || !deleteSubTarget) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/submissions/${deleteSubTarget.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'تعذر حذف التسليم.');
      setSubmissions((prev) => prev.filter((s) => s.id !== deleteSubTarget.id));
      if (selectedSub?.id === deleteSubTarget.id) setSelectedSub(null);
      setDeleteSubTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
      setDeleteSubTarget(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleClearSubmissions = async () => {
    if (!exam) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}/submissions`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'تعذر مسح التسليمات.');
      setSubmissions([]);
      setSelectedSub(null);
      setClearSubsOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
      setClearSubsOpen(false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!exam) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/admin/exams/${exam.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'تعذر حذف الامتحان.');
      router.replace('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ.');
      setDeleteExamOpen(false);
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center" style={{ color: 'var(--mut)' }}>
        جاري تحميل بيانات الامتحان...
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="surface-card p-8">
          <p className="m-0 text-lg font-bold">{error || 'الامتحان غير موجود.'}</p>
          <Link href="/admin" className="btn-pri mt-5 inline-flex min-h-11 items-center px-6 text-sm no-underline">
            العودة للوحة التحكم
          </Link>
        </div>
      </div>
    );
  }

  const examDir = exam.direction ?? 'rtl';
  const examLetters = getOptionLetters(examDir);

  const badgeColors = (pct: number) => {
    if (pct >= 85) return { bg: 'var(--ok-bg)', fg: 'var(--ok-ink)' };
    if (pct >= 60) return { bg: 'var(--pri-l)', fg: 'var(--pri-ink)' };
    if (pct >= 40) return { bg: 'var(--warn-bg)', fg: 'var(--warn-ink)' };
    return { bg: 'var(--bad-bg)', fg: 'var(--bad-ink)' };
  };

  return (
    <div className="min-h-screen">
      <header className="sticky-bar">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/admin"
              className="btn-subtle inline-flex h-10 w-10 shrink-0 items-center justify-center no-underline"
              title="رجوع للوحة التحكم"
            >
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="m-0 truncate text-lg font-black">{exam.title}</h1>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    background: exam.isActive ? 'var(--ok-bg)' : 'var(--warn-bg)',
                    color: exam.isActive ? 'var(--ok-ink)' : 'var(--warn-ink)',
                  }}
                >
                  {exam.isActive ? 'مفتوح' : 'مقفول'}
                </span>
              </div>
              <div className="text-xs" style={{ color: 'var(--mut)' }}>
                {toArabicDigits(exam.questions.length)} سؤال • {toArabicDigits(exam.durationMinutes)} دقيقة •{' '}
                {toArabicDigits(submissions.length)} تسليم
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" style={{ color: 'var(--ok-ink)' }} />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>نسخ رابط الطالب</span>
                </>
              )}
            </button>
            <Link
              href={`/exam/${exam.slug}`}
              target="_blank"
              className="btn-ghost inline-flex min-h-10 items-center gap-1.5 px-3 text-xs no-underline"
            >
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">معاينة</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto flex max-w-6xl gap-2 px-4 pb-2.5">
          {(
            [
              { id: 'results', label: `النتائج (${toArabicDigits(submissions.length)})` },
              { id: 'questions', label: `الأسئلة (${toArabicDigits(exam.questions.length)})` },
              { id: 'settings', label: 'الإعدادات' },
            ] as Array<{ id: TabId; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`${tab === item.id ? 'btn-pri' : 'btn-subtle'} min-h-9 px-4 text-sm`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 pb-16">
        {storage ? <StorageBanner storage={storage} /> : null}

        {error ? (
          <div
            className="mb-4 rounded-xl px-4 py-3 text-sm font-bold"
            style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}
          >
            {error}
          </div>
        ) : null}

        {/* ---------- RESULTS TAB ---------- */}
        {tab === 'results' ? (
          <section className="space-y-4">
            {stats ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="surface-card p-3.5 text-center">
                  <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
                    {toArabicDigits(stats.count)}
                  </b>
                  <span className="text-xs" style={{ color: 'var(--mut)' }}>
                    عدد من أجابوا
                  </span>
                </div>
                <div className="surface-card p-3.5 text-center">
                  <b className="block text-2xl font-black" style={{ color: 'var(--pri-ink)' }}>
                    {toArabicDigits(stats.avg)}٪
                  </b>
                  <span className="text-xs" style={{ color: 'var(--mut)' }}>
                    متوسط النتيجة
                  </span>
                </div>
                <div className="surface-card p-3.5 text-center">
                  <b className="block text-2xl font-black" style={{ color: 'var(--ok-ink)' }}>
                    {toArabicDigits(stats.highest)}٪
                  </b>
                  <span className="text-xs" style={{ color: 'var(--mut)' }}>
                    أعلى درجة
                  </span>
                </div>
                <div className="surface-card p-3.5 text-center">
                  <b className="block text-2xl font-black" style={{ color: 'var(--bad-ink)' }}>
                    {toArabicDigits(stats.lowest)}٪
                  </b>
                  <span className="text-xs" style={{ color: 'var(--mut)' }}>
                    أقل درجة
                  </span>
                </div>
              </div>
            ) : null}

            {/* Toolbar */}
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex min-w-[200px] flex-1 items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--mut)' }}
                  />
                  <input
                    type="search"
                    className="field min-h-10 py-1.5 ps-9 text-sm"
                    placeholder="ابحث باسم الطالب..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="field min-h-10 w-auto py-1.5 text-sm"
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value as FilterMode)}
                >
                  <option value="all">الكل</option>
                  <option value="hasErrors">فيها أخطاء / متروك</option>
                  <option value="perfect">الدرجة الكاملة</option>
                </select>
                <select
                  className="field min-h-10 w-auto py-1.5 text-sm"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortMode)}
                >
                  <option value="newest">الأحدث تسليماً</option>
                  <option value="highest">الأعلى درجة</option>
                  <option value="lowest">الأقل درجة</option>
                  <option value="name">حسب الاسم</option>
                </select>
                <button
                  type="button"
                  disabled={filteredSubs.length === 0}
                  onClick={handleExportCsv}
                  className="btn-subtle inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold"
                >
                  <Download className="h-4 w-4" />
                  <span>تصدير CSV</span>
                </button>
              </div>
            </div>

            {submissions.length === 0 ? (
              <div className="surface-card p-10 text-center">
                <p className="m-0 text-lg font-bold">لا توجد تسليمات حتى الآن</p>
                <p className="mt-1.5 mb-5 text-sm" style={{ color: 'var(--mut)' }}>
                  انسخ رابط الامتحان وأرسله للطلاب، وبمجرد ما أي طالب يسلّم ستظهر نتيجته وتفاصيل
                  أخطائه هنا فوراً.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="btn-pri inline-flex min-h-11 items-center gap-2 px-6 text-sm"
                >
                  <Copy className="h-4 w-4" />
                  <span>نسخ رابط الامتحان</span>
                </button>
              </div>
            ) : filteredSubs.length === 0 ? (
              <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--mut)' }}>
                لا توجد نتائج مطابقة للبحث أو الفلتر الحالي.
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="surface-card hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-start text-sm">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--line)', color: 'var(--mut)' }}>
                        <th className="px-4 py-3 text-start font-bold">اسم الطالب</th>
                        <th className="px-3 py-3 text-center font-bold">الدرجة</th>
                        <th className="px-3 py-3 text-center font-bold">صحيحة</th>
                        <th className="px-3 py-3 text-center font-bold">خاطئة</th>
                        <th className="px-3 py-3 text-center font-bold">متروكة</th>
                        <th className="px-3 py-3 text-center font-bold">الوقت</th>
                        <th className="px-3 py-3 text-start font-bold">تاريخ التسليم</th>
                        <th className="px-4 py-3 text-center font-bold">التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSubs.map((s) => {
                        const bc = badgeColors(s.percentage);
                        return (
                          <tr
                            key={s.id}
                            className="transition-colors hover:bg-[var(--opt-bg)]"
                            style={{ borderBottom: '1px solid var(--line)' }}
                          >
                            <td className="px-4 py-3 font-bold">
                              <div>{s.studentName}</div>
                              {s.autoSubmitted ? (
                                <span className="text-[11px] font-semibold" style={{ color: 'var(--bad-ink)' }}>
                                  تسليم تلقائي عند انتهاء الوقت
                                </span>
                              ) : null}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                                style={{ background: bc.bg, color: bc.fg }}
                              >
                                {s.total > 0
                                  ? `${toArabicDigits(s.score)}/${toArabicDigits(s.total)} (${toArabicDigits(s.percentage)}٪)`
                                  : `${toArabicDigits(s.writtenAnswered ?? 0)}/${toArabicDigits(s.writtenTotal ?? 0)} مقالي`}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center font-bold" style={{ color: 'var(--ok-ink)' }}>
                              {toArabicDigits(s.rightCount)}
                            </td>
                            <td className="px-3 py-3 text-center font-bold" style={{ color: 'var(--bad-ink)' }}>
                              {toArabicDigits(s.wrongCount)}
                            </td>
                            <td className="px-3 py-3 text-center font-bold" style={{ color: 'var(--warn-ink)' }}>
                              {toArabicDigits(s.skippedCount)}
                            </td>
                            <td className="px-3 py-3 text-center tabular-nums" dir="ltr">
                              {toArabicDigits(formatDurationClock(s.usedSeconds))}
                            </td>
                            <td className="px-3 py-3 text-xs" style={{ color: 'var(--mut)' }}>
                              {formatArabicDateTime(s.submittedAt)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDetailFilter(s.wrongCount + s.skippedCount > 0 ? 'wrong' : 'all');
                                    setSelectedSub(s);
                                  }}
                                  className="btn-ghost inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>عرض الأخطاء</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteSubTarget(s)}
                                  title="حذف التسليم"
                                  className="btn-danger grid h-8 w-8 place-items-center rounded-lg"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 md:hidden">
                  {filteredSubs.map((s) => {
                    const bc = badgeColors(s.percentage);
                    return (
                      <article key={s.id} className="surface-card p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <b className="text-base">{s.studentName}</b>
                            <div className="text-xs" style={{ color: 'var(--mut)' }}>
                              {formatArabicDateTime(s.submittedAt)}
                            </div>
                          </div>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                            style={{ background: bc.bg, color: bc.fg }}
                          >
                            {s.total > 0
                              ? `${toArabicDigits(s.score)}/${toArabicDigits(s.total)} (${toArabicDigits(s.percentage)}٪)`
                              : `${toArabicDigits(s.writtenAnswered ?? 0)}/${toArabicDigits(s.writtenTotal ?? 0)} مقالي`}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
                          <span className="rounded-full px-2.5 py-0.5" style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}>
                            صح: {toArabicDigits(s.rightCount)}
                          </span>
                          <span className="rounded-full px-2.5 py-0.5" style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}>
                            غلط: {toArabicDigits(s.wrongCount)}
                          </span>
                          <span className="rounded-full px-2.5 py-0.5" style={{ background: 'var(--warn-bg)', color: 'var(--warn-ink)' }}>
                            متروك: {toArabicDigits(s.skippedCount)}
                          </span>
                          <span className="rounded-full px-2.5 py-0.5" style={{ background: 'var(--info-bg)', color: 'var(--info-ink)' }}>
                            {toArabicDigits(formatDurationClock(s.usedSeconds))}
                          </span>
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailFilter(s.wrongCount + s.skippedCount > 0 ? 'wrong' : 'all');
                              setSelectedSub(s);
                            }}
                            className="btn-pri min-h-9 flex-1 text-xs"
                          >
                            عرض الأخطاء والتفاصيل
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSubTarget(s)}
                            className="btn-danger grid h-9 w-9 place-items-center"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        ) : null}

        {/* ---------- QUESTIONS TAB ---------- */}
        {tab === 'questions' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="m-0 text-sm" style={{ color: 'var(--mut)' }}>
                أضف الأسئلة وعدّلها ورتّبها كما تريد. التعديلات تظهر للطلاب الجدد فوراً ولا تؤثر على
                درجات التسليمات القديمة.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingQ(null);
                  setQError('');
                  setQModalOpen(true);
                }}
                className="btn-pri inline-flex min-h-10 items-center gap-1.5 px-5 text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة سؤال جديد</span>
              </button>
            </div>

            {exam.questions.length === 0 ? (
              <div className="surface-card p-10 text-center">
                <p className="m-0 text-lg font-bold">لا توجد أسئلة في هذا الامتحان بعد</p>
                <p className="mt-1 mb-5 text-sm" style={{ color: 'var(--mut)' }}>
                  ابدأ بإضافة أول سؤال مع ٤ اختيارات وتحديد الإجابة الصحيحة.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingQ(null);
                    setQError('');
                    setQModalOpen(true);
                  }}
                  className="btn-pri inline-flex min-h-11 items-center gap-2 px-6 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة أول سؤال</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {exam.questions.map((q, idx) => (
                  <article key={q.id} dir={examDir} className="surface-card p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold"
                          style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                        >
                          {examDir === 'ltr' ? idx + 1 : toArabicDigits(idx + 1)}
                        </span>
                        <div className="min-w-0 flex-1 pt-0.5 text-base font-bold leading-relaxed">
                          {q.section ? (
                            <div className="mb-1 text-[11px] font-bold" style={{ color: 'var(--mut)' }}>
                              {q.section}
                              {q.type === 'written' ? ' · مقالي' : ''}
                            </div>
                          ) : null}
                          <MathText text={q.text} />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveQuestion(idx, -1)}
                          title="تحريك لأعلى"
                          className="btn-subtle grid h-8 w-8 place-items-center rounded-lg"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === exam.questions.length - 1}
                          onClick={() => void handleMoveQuestion(idx, 1)}
                          title="تحريك لأسفل"
                          className="btn-subtle grid h-8 w-8 place-items-center rounded-lg"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQ(q);
                            setQError('');
                            setQModalOpen(true);
                          }}
                          title="تعديل"
                          className="btn-ghost grid h-8 w-8 place-items-center rounded-lg"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteQTarget(q)}
                          title="حذف"
                          className="btn-danger grid h-8 w-8 place-items-center rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {q.code ? <CodeBlock code={q.code} /> : null}

                    {q.type === 'written' ? (
                      <div
                        className="mt-3 rounded-xl px-3 py-2 text-xs font-bold"
                        style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                      >
                        {examDir === 'ltr' ? 'Written question (open text answer)' : 'سؤال مقالي (إجابة نصية)'}
                      </div>
                    ) : (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {(q.options ?? []).map((opt, optIdx) => {
                          const isRight = optIdx === q.correctIndex;
                          return (
                            <div
                              key={optIdx}
                              className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm"
                              style={{
                                background: isRight ? 'var(--ok-bg)' : 'var(--opt-bg)',
                                border: `1px solid ${isRight ? 'var(--ok)' : 'var(--line)'}`,
                              }}
                            >
                              <span
                                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                                style={{
                                  background: isRight ? 'var(--ok)' : 'var(--lt-bg)',
                                  color: isRight ? '#fff' : 'var(--pri-ink)',
                                }}
                              >
                                {examLetters[optIdx]}
                              </span>
                              <span className="min-w-0 break-words font-semibold">
                                <MathText text={opt} />
                              </span>
                              {isRight ? (
                                <Check className="ms-auto h-4 w-4 shrink-0" style={{ color: 'var(--ok-ink)' }} />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.solution ? (
                      <div
                        className="mt-2.5 rounded-lg px-3 py-1.5 text-xs"
                        style={{ background: 'var(--sol-bg)', color: 'var(--mut)' }}
                      >
                        <b className="me-1" style={{ color: 'var(--ink)' }}>
                          الحل:
                        </b>
                        <MathText text={q.solution} />
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* ---------- SETTINGS TAB ---------- */}
        {tab === 'settings' ? (
          <section className="mx-auto max-w-2xl space-y-5">
            <form onSubmit={handleSaveSettings} className="surface-card space-y-4 p-6">
              <h2 className="m-0 text-lg font-black">إعدادات الامتحان</h2>

              <div>
                <label htmlFor="s-title" className="mb-1.5 block text-sm font-bold">
                  عنوان الامتحان
                </label>
                <input
                  id="s-title"
                  type="text"
                  className="field"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={120}
                />
              </div>

              <div>
                <label htmlFor="s-desc" className="mb-1.5 block text-sm font-bold">
                  الوصف
                </label>
                <input
                  id="s-desc"
                  type="text"
                  className="field"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={400}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="s-duration" className="mb-1.5 block text-sm font-bold">
                    المدة الزمنية (بالدقائق)
                  </label>
                  <input
                    id="s-duration"
                    type="number"
                    min={1}
                    max={360}
                    className="field"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="s-dir" className="mb-1.5 block text-sm font-bold">
                    اتجاه الأسئلة
                  </label>
                  <select
                    id="s-dir"
                    className="field"
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as ExamDirection)}
                  >
                    <option value="rtl">عربي (من اليمين لليسار)</option>
                    <option value="ltr">إنجليزي (من اليسار لليمين)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 pt-1 text-sm">
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pri)]"
                  />
                  <span>الامتحان مفتوح ويستقبل إجابات الطلاب</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={showSolutions}
                    onChange={(e) => setShowSolutions(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pri)]"
                  />
                  <span>إظهار الحل المختصر للطالب بعد التسليم</span>
                </label>
              </div>

              {settingsMsg ? (
                <p className="m-0 text-sm font-bold" style={{ color: 'var(--ok-ink)' }}>
                  {settingsMsg}
                </p>
              ) : null}

              <div className="pt-2">
                <button type="submit" disabled={savingSettings} className="btn-pri min-h-11 px-7 text-sm">
                  {savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
                </button>
              </div>
            </form>

            <div className="surface-card space-y-3 p-6">
              <h3 className="m-0 text-base font-extrabold" style={{ color: 'var(--bad-ink)' }}>
                منطقة حساسة
              </h3>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submissions.length === 0}
                  onClick={() => setClearSubsOpen(true)}
                  className="btn-danger min-h-10 px-4 text-sm"
                >
                  مسح جميع التسليمات ({toArabicDigits(submissions.length)})
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteExamOpen(true)}
                  className="btn-danger min-h-10 px-4 text-sm"
                >
                  حذف الامتحان بالكامل
                </button>
              </div>
            </div>
          </section>
        ) : null}
      </main>

      {/* ---------- SUBMISSION DETAIL MODAL ---------- */}
      {selectedSub ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-5"
          style={{ background: 'var(--overlay)' }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-5 shadow-2xl sm:p-6"
            style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="m-0 text-xl font-black">{selectedSub.studentName}</h2>
                <div className="mt-1 text-xs" style={{ color: 'var(--mut)' }}>
                  {formatArabicDateTime(selectedSub.submittedAt)} • الزمن:{' '}
                  {toArabicDigits(formatDurationClock(selectedSub.usedSeconds))}
                  {selectedSub.autoSubmitted ? ' • تسليم تلقائي' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="btn-subtle grid h-9 w-9 shrink-0 place-items-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
              <span className="rounded-full px-3 py-1" style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}>
                {selectedSub.total > 0
                  ? `الدرجة: ${toArabicDigits(selectedSub.score)} / ${toArabicDigits(selectedSub.total)} (${toArabicDigits(selectedSub.percentage)}٪)`
                  : `المقالي المجاب: ${toArabicDigits(selectedSub.writtenAnswered ?? 0)} / ${toArabicDigits(selectedSub.writtenTotal ?? 0)}`}
              </span>
              <span className="rounded-full px-3 py-1" style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}>
                صحيحة: {toArabicDigits(selectedSub.rightCount)}
              </span>
              <span className="rounded-full px-3 py-1" style={{ background: 'var(--bad-bg)', color: 'var(--bad-ink)' }}>
                خاطئة: {toArabicDigits(selectedSub.wrongCount)}
              </span>
              <span className="rounded-full px-3 py-1" style={{ background: 'var(--warn-bg)', color: 'var(--warn-ink)' }}>
                متروكة: {toArabicDigits(selectedSub.skippedCount)}
              </span>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDetailFilter('wrong')}
                className={`${detailFilter === 'wrong' ? 'btn-pri' : 'btn-subtle'} min-h-9 px-3.5 text-xs`}
              >
                الغلط والمتروك فقط ({toArabicDigits(selectedSub.wrongCount + selectedSub.skippedCount)})
              </button>
              <button
                type="button"
                onClick={() => setDetailFilter('all')}
                className={`${detailFilter === 'all' ? 'btn-pri' : 'btn-subtle'} min-h-9 px-3.5 text-xs`}
              >
                كل الأسئلة ({toArabicDigits(selectedSub.answers.length)})
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {(() => {
                const items =
                  detailFilter === 'wrong'
                    ? selectedSub.answers.filter((a) => a.status !== 'ok')
                    : selectedSub.answers;
                if (items.length === 0) {
                  return (
                    <div
                      className="rounded-xl p-6 text-center font-bold"
                      style={{ background: 'var(--ok-bg)', color: 'var(--ok-ink)' }}
                    >
                      الطالب حل جميع الأسئلة بشكل صحيح 🎉
                    </div>
                  );
                }
                return items.map((ans) => {
                  const originalIdx = selectedSub.answers.findIndex((x) => x.questionId === ans.questionId);
                  const borderColor =
                    ans.status === 'ok'
                      ? 'var(--ok)'
                      : ans.status === 'bad'
                        ? 'var(--bad)'
                        : 'var(--warn)';
                  return (
                    <div
                      key={ans.questionId}
                      dir={examDir}
                      className="rounded-xl p-4"
                      style={{
                        background: 'var(--opt-bg)',
                        border: '1px solid var(--line)',
                        borderInlineStart: `4px solid ${borderColor}`,
                      }}
                    >
                      <div className="mb-2 flex items-start gap-2.5">
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                          style={{ background: 'var(--pri-l)', color: 'var(--pri-ink)' }}
                        >
                          {examDir === 'ltr' ? originalIdx + 1 : toArabicDigits(originalIdx + 1)}
                        </span>
                        <div className="min-w-0 flex-1 text-sm font-bold leading-relaxed">
                          <MathText text={ans.questionText} />
                        </div>
                      </div>

                      {ans.code ? <CodeBlock code={ans.code} /> : null}

                      {ans.type === 'written' ? (
                        <div
                          className="mt-2 rounded-lg px-3 py-2 text-xs"
                          style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
                        >
                          <b className="mb-1 block" style={{ color: 'var(--mut)' }}>
                            {examDir === 'ltr' ? 'Student answer:' : 'إجابة الطالب:'}
                          </b>
                          <div className="whitespace-pre-wrap leading-relaxed">
                            {ans.writtenAnswer || (examDir === 'ltr' ? '— (No answer)' : '— (لم يجب الطالب)')}
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-1.5 text-sm sm:grid-cols-2">
                          {(ans.options ?? []).map((opt, optIdx) => {
                            const isRight = optIdx === ans.correctIndex;
                            const isPickedWrong = !isRight && optIdx === ans.selectedIndex;
                            return (
                              <div
                                key={optIdx}
                                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
                                style={{
                                  background: isRight
                                    ? 'var(--ok-bg)'
                                    : isPickedWrong
                                      ? 'var(--bad-bg)'
                                      : 'var(--card)',
                                  border: `1px solid ${
                                    isRight ? 'var(--ok)' : isPickedWrong ? 'var(--bad)' : 'var(--line)'
                                  }`,
                                }}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="font-extrabold">{examLetters[optIdx]})</span>
                                  <span className="min-w-0 break-words">
                                    <MathText text={opt} />
                                  </span>
                                </div>
                                {isRight ? (
                                  <span className="shrink-0 text-[11px] font-bold" style={{ color: 'var(--ok-ink)' }}>
                                    الصح
                                  </span>
                                ) : isPickedWrong ? (
                                  <span className="shrink-0 text-[11px] font-bold" style={{ color: 'var(--bad-ink)' }}>
                                    إجابة الطالب
                                  </span>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {ans.status === 'skip' ? (
                        <div className="mt-2 text-xs font-bold" style={{ color: 'var(--warn-ink)' }}>
                          لم يُجب الطالب على هذا السؤال.
                        </div>
                      ) : null}

                      {ans.solution ? (
                        <div
                          className="mt-2 rounded-lg px-3 py-1.5 text-xs"
                          style={{ background: 'var(--sol-bg)' }}
                        >
                          <b className="me-1">الحل:</b>
                          <MathText text={ans.solution} />
                        </div>
                      ) : null}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      ) : null}

      <QuestionFormModal
        open={qModalOpen}
        direction={examDir}
        initialQuestion={editingQ}
        saving={savingQ}
        error={qError}
        onSave={(payload) => void handleSaveQuestion(payload)}
        onClose={() => {
          setQModalOpen(false);
          setEditingQ(null);
        }}
      />

      <ConfirmModal
        open={deleteQTarget !== null}
        title="حذف السؤال؟"
        message="سيتم حذف هذا السؤال من الامتحان للطلاب الجدد (لن تتأثر درجات التسليمات القديمة)."
        confirmLabel="نعم، احذف"
        danger
        loading={busyAction}
        onConfirm={() => void handleDeleteQuestion()}
        onCancel={() => setDeleteQTarget(null)}
      />

      <ConfirmModal
        open={deleteSubTarget !== null}
        title="حذف تسليم الطالب؟"
        message={
          deleteSubTarget ? `هل تريد حذف نتيجة الطالب «${deleteSubTarget.studentName}»؟` : ''
        }
        confirmLabel="نعم، احذف"
        danger
        loading={busyAction}
        onConfirm={() => void handleDeleteSubmission()}
        onCancel={() => setDeleteSubTarget(null)}
      />

      <ConfirmModal
        open={clearSubsOpen}
        title="مسح جميع التسليمات؟"
        message={`سيتم حذف جميع نتائج الطلاب (${toArabicDigits(submissions.length)} تسليم) مع الاحتفاظ بالأسئلة كما هي.`}
        confirmLabel="نعم، امسح الكل"
        danger
        loading={busyAction}
        onConfirm={() => void handleClearSubmissions()}
        onCancel={() => setClearSubsOpen(false)}
      />

      <ConfirmModal
        open={deleteExamOpen}
        title="حذف الامتحان بالكامل؟"
        message={`سيتم حذف «${exam.title}» وجميع أسئلته وتسليماته نهائياً.`}
        confirmLabel="نعم، احذف الامتحان"
        danger
        loading={busyAction}
        onConfirm={() => void handleDeleteExam()}
        onCancel={() => setDeleteExamOpen(false)}
      />
    </div>
  );
}

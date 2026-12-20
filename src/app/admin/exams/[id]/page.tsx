import { redirect } from 'next/navigation';
import { ExamAdminManager } from '@/components/ExamAdminManager';
import { isAdminAuthenticated } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminExamDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    redirect('/admin');
  }

  const { id } = await params;
  const sp = await searchParams;
  const initialTab =
    sp.tab === 'questions' ? 'questions' : sp.tab === 'settings' ? 'settings' : 'results';

  return <ExamAdminManager examId={id} initialTab={initialTab} />;
}

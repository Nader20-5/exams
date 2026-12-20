import { AdminDashboard } from '@/components/AdminDashboard';
import { getAdminAuthConfig, isAdminAuthenticated } from '@/lib/auth';
import { getStorageStatus } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const [authenticated] = await Promise.all([isAdminAuthenticated()]);
  const cfg = getAdminAuthConfig();
  const storage = getStorageStatus();

  return (
    <AdminDashboard
      initialAuthenticated={authenticated}
      authConfigured={cfg.configured}
      isDevFallback={cfg.isDevFallback}
      initialStorage={storage}
    />
  );
}

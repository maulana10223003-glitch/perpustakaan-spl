import { Suspense } from 'react';
import { connection } from 'next/server';
import { getSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { fmtLongDateLocal } from '@/lib/format';
import { DashboardShell } from './dashboard-shell';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7FBFE]" />}>
      <ShellWithSession>{children}</ShellWithSession>
    </Suspense>
  );
}

async function ShellWithSession({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await getSession();

  if (!session?.user) {
    return <>{children}</>;
  }

  const config = loadProductConfig();
  const userName = session.user.name ?? session.user.email ?? 'Pengguna';
  const todayLabel = fmtLongDateLocal(new Date());

  return (
    <DashboardShell
      userName={userName}
      userRole={session.user.role}
      todayLabel={todayLabel}
      features={config.features}
    >
      {children}
    </DashboardShell>
  );
}

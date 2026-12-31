'use client';

import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';

const ROLE_LABEL: Record<string, string> = {
  PUSTAKAWAN: 'Pustakawan',
  MAHASISWA: 'Mahasiswa',
  DOSEN: 'Dosen',
};

export function AuthNav() {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return <div className="text-sm text-slate-500">Memuat sesi...</div>;
  }

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
      >
        Masuk
      </Link>
    );
  }

  const roleLabel = ROLE_LABEL[session.user.role] ?? session.user.role;

  return (
    <div className="flex items-center gap-3">
      <div className="text-right text-sm">
        <p className="font-medium text-slate-900">{session.user.name ?? session.user.email}</p>
        <p className="text-xs text-slate-500">{roleLabel}</p>
      </div>
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: '/login' })}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        Keluar
      </button>
    </div>
  );
}

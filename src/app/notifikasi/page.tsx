import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { FeatureDisabledCard } from '@/components/ui';
import { NotifikasiClient } from './notifikasi-client';

export const instant = false;

export default function NotifikasiPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <NotifikasiPageContent />
    </Suspense>
  );
}

async function NotifikasiPageContent() {
  const session = await requireSession();
  await connection();
  const config = loadProductConfig();

  if (!config.features.notifikasiInApp) {
    return <FeatureDisabledCard featureName="Pemberitahuan In-App" />;
  }

  if (session.user.role === 'PUSTAKAWAN') {
    return (
      <div className="card p-6">
        <p className="text-sm text-slate-600">
          Halaman pesan in-app ini ditujukan untuk akun anggota (mahasiswa/dosen).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pesan Pribadi</h1>
        <p className="mt-1 text-sm text-slate-500">Daftar pesan terkait aktivitas keanggotaan Anda.</p>
      </div>
      <NotifikasiClient />
    </div>
  );
}

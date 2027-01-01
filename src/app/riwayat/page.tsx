import { getServerSession } from 'next-auth';

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { loadProductConfig } from '@/lib/config';
import { RiwayatClient } from './riwayat-client';

export default async function RiwayatPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');

  const config = loadProductConfig();
  if (!config.features.riwayatPeminjaman) {
    return (
      <main className="px-6 py-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          <h1 className="text-lg font-semibold">Fitur Riwayat Peminjaman tidak aktif</h1>
          <p className="mt-2 text-sm">Fitur ini tidak tersedia pada konfigurasi produk ini.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Variabel</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Riwayat Peminjaman</h1>
          <p className="mt-2 text-sm text-slate-600">
            {session.user.role === 'PUSTAKAWAN'
              ? 'Lihat riwayat peminjaman seluruh anggota (FR-RWT-01/02).'
              : 'Lihat riwayat peminjaman Anda sendiri (FR-RWT-01/02).'}
          </p>
        </div>
        <RiwayatClient role={session.user.role} />
      </div>
    </main>
  );
}

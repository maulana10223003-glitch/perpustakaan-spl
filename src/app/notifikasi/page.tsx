import { getServerSession } from 'next-auth';

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import { loadProductConfig } from '@/lib/config';
import { NotifikasiClient } from './notifikasi-client';

export default async function NotifikasiPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');

  const config = loadProductConfig();
  if (!config.features.notifikasiInApp) {
    return (
      <main className="px-6 py-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          <h1 className="text-lg font-semibold">Fitur Notifikasi In-App tidak aktif</h1>
          <p className="mt-2 text-sm">Fitur ini tidak tersedia pada konfigurasi produk ini.</p>
        </div>
      </main>
    );
  }

  // API notifikasi ditujukan untuk anggota.
  if (session.user.role === 'PUSTAKAWAN') {
    return (
      <main className="px-6 py-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-slate-800">
          <h1 className="text-lg font-semibold">Notifikasi</h1>
          <p className="mt-2 text-sm text-slate-600">Notifikasi in-app ditujukan untuk akun anggota (mahasiswa/dosen).</p>
        </div>
      </main>
    );
  }

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Variabel</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Notifikasi</h1>
          <p className="mt-2 text-sm text-slate-600">Notifikasi in-app terkait peminjaman/pengembalian/perpanjangan/reservasi (FR-NTF-01).</p>
        </div>
        <NotifikasiClient />
      </div>
    </main>
  );
}

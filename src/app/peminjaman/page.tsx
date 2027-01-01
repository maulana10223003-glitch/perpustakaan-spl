import { requireRole } from '@/lib/auth-guard';

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { PeminjamanClient } from './peminjaman-client';

export default async function PeminjamanPage() {
  await requireRole(['PUSTAKAWAN']);

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Inti</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Peminjaman</h1>
          <p className="mt-2 text-sm text-slate-600">
            Catat transaksi peminjaman buku (maksimal sesuai aturan anggota, atomik untuk multi-buku) (FR-PJM-01/02).
          </p>
        </div>
        <PeminjamanClient />
      </div>
    </main>
  );
}

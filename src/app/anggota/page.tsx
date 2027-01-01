import { requireRole } from '@/lib/auth-guard';

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { prisma } from '@/lib/prisma';
import { AnggotaClient } from './anggota-client';

export default async function AnggotaPage() {
  await requireRole(['PUSTAKAWAN']);

  const aturan = await prisma.aturanPeminjaman.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      kategori: true,
      maxBuku: true,
      lamaPinjamHari: true,
      maxPerpanjangan: true,
      tarifDendaPerHari: true,
    },
  });

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Inti</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Manajemen Anggota</h1>
          <p className="mt-2 text-sm text-slate-600">
            Daftar, tambah, ubah data, dan ubah status keanggotaan mahasiswa/dosen (FR-AGT-01 s.d. FR-AGT-03).
          </p>
        </div>
        <AnggotaClient aturan={aturan} />
      </div>
    </main>
  );
}

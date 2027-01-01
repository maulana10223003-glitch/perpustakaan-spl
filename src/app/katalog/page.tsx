import { requireSession } from '@/lib/auth-guard';

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { KatalogClient } from './katalog-client';

export default async function KatalogPage() {
  const session = await requireSession();
  const canManage = session.user.role === 'PUSTAKAWAN';

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Inti</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Katalog Buku</h1>
          <p className="mt-2 text-sm text-slate-600">
            {canManage
              ? 'Cari, tambah, dan kelola data buku/eksemplar (FR-KTG-01 s.d. FR-KTG-03).'
              : 'Cari dan lihat ketersediaan buku perpustakaan (FR-KTG-03).'}
          </p>
        </div>
        <KatalogClient canManage={canManage} />
      </div>
    </main>
  );
}

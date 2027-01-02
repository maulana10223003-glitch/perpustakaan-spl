import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth-guard';
import { prisma } from '@/lib/prisma';
import { Badge, PageHeader } from '@/components/ui';
import { EksemplarManager } from './eksemplar-manager';

export const instant = false;

export default function BukuDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <BukuDetailContent params={params} />
    </Suspense>
  );
}

async function BukuDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  await connection();
  const canManage = session.user.role === 'PUSTAKAWAN';
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const buku = await prisma.buku.findUnique({
    where: { id },
    select: {
      id: true,
      isbn: true,
      judul: true,
      penerbit: true,
      tahun: true,
      pengarang: { select: { id: true, nama: true }, orderBy: { nama: 'asc' } },
      eksemplar: {
        select: { id: true, lokasiRak: true, kondisi: true, status: true },
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!buku) notFound();

  const jumlahTersedia = buku.eksemplar.filter((e) => e.status === 'TERSEDIA').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detail Buku"
        breadcrumb="Detail Buku"
        subtitle="Informasi bibliografi dan ketersediaan eksemplar fisik buku."
        actions={
          <Link href="/katalog" className="btn-outline">
            Kembali ke Katalog
          </Link>
        }
      />

      <section className="card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-900">{buku.judul}</h2>
          {jumlahTersedia > 0 ? (
            <Badge status="TERSEDIA" label={`Tersedia (${jumlahTersedia})`} />
          ) : (
            <Badge status="DIPINJAM" label="Sedang Dipinjam Semua" />
          )}
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">ISBN</p>
            <p className="mt-1 font-mono text-sm text-slate-800">{buku.isbn}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Pengarang</p>
            <p className="mt-1 text-sm text-slate-800">
              {buku.pengarang.length > 0 ? buku.pengarang.map((p) => p.nama).join(', ') : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Penerbit / Tahun</p>
            <p className="mt-1 text-sm text-slate-800">
              {buku.penerbit ?? '-'}{' '}
              {buku.tahun ? <span className="text-slate-500">({buku.tahun})</span> : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Eksemplar</p>
            <p className="mt-1 text-sm font-bold text-slate-800">{buku.eksemplar.length}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Eksemplar Tersedia</p>
            <p className="mt-1 text-sm font-bold text-emerald-700">{jumlahTersedia}</p>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Eksemplar</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {canManage
              ? 'Pustakawan dapat menambah eksemplar baru atau mengubah rak, kondisi, dan status eksemplar.'
              : 'Daftar lokasi rak, kondisi, dan status ketersediaan tiap eksemplar.'}
          </p>
        </div>

        <div className="p-6">
          {canManage ? (
            <EksemplarManager
              bukuId={buku.id}
              initialItems={buku.eksemplar.map((e) => ({
                id: e.id,
                lokasiRak: e.lokasiRak,
                kondisi: e.kondisi,
                status: e.status,
              }))}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Kode Eksemplar</th>
                    <th>Lokasi Rak</th>
                    <th>Kondisi</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {buku.eksemplar.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                        Belum ada eksemplar untuk buku ini.
                      </td>
                    </tr>
                  ) : (
                    buku.eksemplar.map((e) => (
                      <tr key={e.id}>
                        <td className="font-mono text-xs font-semibold text-slate-700">{e.id}</td>
                        <td className="text-xs">{e.lokasiRak ?? '-'}</td>
                        <td>
                          <Badge status={e.kondisi} />
                        </td>
                        <td>
                          <Badge status={e.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

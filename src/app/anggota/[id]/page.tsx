import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/auth-guard';
import { prisma } from '@/lib/prisma';
import { fmtDate, rupiah, statusLabel } from '@/lib/format';
import { Badge, PageHeader } from '@/components/ui';

export const instant = false;

export default function AnggotaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <AnggotaDetailContent params={params} />
    </Suspense>
  );
}

async function AnggotaDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(['PUSTAKAWAN']);
  await connection();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const anggota = await prisma.anggota.findUnique({
    where: { id },
    select: {
      id: true,
      nama: true,
      kategori: true,
      email: true,
      status: true,
      aturanPeminjamanId: true,
      aturanPeminjaman: {
        select: {
          id: true,
          kategori: true,
          maxBuku: true,
          lamaPinjamHari: true,
          maxPerpanjangan: true,
          tarifDendaPerHari: true,
        },
      },
      mahasiswa: { select: { nim: true } },
      dosen: { select: { nidn: true } },
      peminjaman: {
        orderBy: { tanggalPinjam: 'desc' },
        take: 10,
        select: {
          id: true,
          tanggalPinjam: true,
          itemPeminjaman: {
            select: {
              id: true,
              status: true,
              jatuhTempo: true,
              eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
            },
          },
        },
      },
    },
  });

  if (!anggota) notFound();

  const identitas = anggota.mahasiswa?.nim ?? anggota.dosen?.nidn ?? '-';
  const itemRows = anggota.peminjaman.flatMap((p) =>
    p.itemPeminjaman.map((it) => ({
      peminjamanId: p.id,
      tanggalPinjam: p.tanggalPinjam.toISOString(),
      itemId: it.id,
      judul: it.eksemplar.buku.judul,
      kodeEksemplar: it.eksemplar.id,
      jatuhTempo: it.jatuhTempo.toISOString(),
      status: it.status,
    })),
  );
  const jumlahItemAktif = itemRows.filter(
    (r) => r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG',
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detail Anggota"
        breadcrumb="Detail Anggota"
        subtitle={`Profil lengkap dan riwayat pinjaman terbaru untuk ${anggota.nama}.`}
        actions={
          <Link href="/anggota" className="btn-outline">
            Kembali ke Daftar Anggota
          </Link>
        }
      />

      <section className="card p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Informasi Keanggotaan</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Nama Lengkap</p>
            <p className="mt-1 text-base font-bold text-slate-900">{anggota.nama}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Status Keanggotaan</p>
            <p className="mt-1">
              <Badge status={anggota.status} />
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Kategori</p>
            <p className="mt-1 text-sm font-medium text-slate-800">{statusLabel(anggota.kategori)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {anggota.kategori === 'MAHASISWA' ? 'NIM' : 'NIDN'}
            </p>
            <p className="mt-1 font-mono text-sm text-slate-800">{identitas}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Email</p>
            <p className="mt-1 text-sm text-slate-800">{anggota.email ?? '-'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">ID Anggota</p>
            <p className="mt-1 text-sm text-slate-800">#{anggota.id}</p>
          </div>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-500">Item Pinjaman Aktif</p>
          <p className="mt-2 text-3xl font-extrabold text-[#0868CE]">{jumlahItemAktif}</p>
          <p className="mt-1 text-xs text-slate-500">
            Maksimal {anggota.aturanPeminjaman.maxBuku} buku
          </p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-500">Total Transaksi Peminjaman</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{anggota.peminjaman.length}</p>
          <p className="mt-1 text-xs text-slate-500">10 transaksi terbaru ditampilkan</p>
        </div>
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-500">Aturan Peminjaman</p>
          <p className="mt-2 text-sm font-bold text-slate-800">
            {statusLabel(anggota.aturanPeminjaman.kategori)} · Maks {anggota.aturanPeminjaman.maxBuku}{' '}
            buku · {anggota.aturanPeminjaman.lamaPinjamHari} hari
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Perpanjangan maks {anggota.aturanPeminjaman.maxPerpanjangan}x · Denda{' '}
            {rupiah(anggota.aturanPeminjaman.tarifDendaPerHari)}/hari
          </p>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Riwayat Peminjaman Terbaru</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Menampilkan hingga 10 transaksi peminjaman terakhir anggota ini.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>ID</th>
                <th>Tanggal Pinjam</th>
                <th>Item / Buku</th>
                <th>Jatuh Tempo</th>
                <th>Status Item</th>
              </tr>
            </thead>
            <tbody>
              {itemRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    Belum ada transaksi peminjaman.
                  </td>
                </tr>
              ) : (
                itemRows.map((r) => (
                  <tr key={r.itemId}>
                    <td className="font-mono text-xs">#{r.peminjamanId}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalPinjam)}</td>
                    <td>
                      <p className="font-semibold text-slate-800">{r.judul}</p>
                      <p className="font-mono text-xs text-slate-400">Eksemplar: {r.kodeEksemplar}</p>
                    </td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(r.jatuhTempo)}</td>
                    <td>
                      <Badge status={r.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

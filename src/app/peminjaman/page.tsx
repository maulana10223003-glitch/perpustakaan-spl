import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireRole } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { nowMsUtc } from '@/lib/format';
import { PeminjamanClient, type AnggotaOption, type EksemplarOption, type LoanRow } from './peminjaman-client';
import type { AturanDto, Kategori } from '@/types/domain';

export const instant = false;

export default function PeminjamanPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <PeminjamanPageContent />
    </Suspense>
  );
}

async function PeminjamanPageContent() {
  await requireRole(['PUSTAKAWAN']);
  await connection();
  const config = loadProductConfig();

  if (!config.features.peminjaman) {
    return <FeatureDisabledCard featureName="Transaksi Peminjaman" />;
  }

  const [anggotaRows, activeItems, eksemplarRows, itemRows] = await Promise.all([
    prisma.anggota.findMany({
      orderBy: [{ nama: 'asc' }, { id: 'asc' }],
      include: {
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
      },
    }),
    prisma.itemPeminjaman.findMany({
      where: { status: { in: ['DIPINJAM', 'DIPERPANJANG'] } },
      select: { peminjaman: { select: { anggotaId: true } } },
    }),
    prisma.eksemplar.findMany({
      where: { status: 'TERSEDIA' },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        lokasiRak: true,
        buku: { select: { id: true, judul: true, isbn: true } },
      },
    }),
    prisma.itemPeminjaman.findMany({
      take: 500,
      orderBy: [{ peminjaman: { tanggalPinjam: 'desc' } }, { id: 'desc' }],
      include: {
        peminjaman: {
          select: {
            tanggalPinjam: true,
            anggota: {
              select: {
                id: true,
                nama: true,
                kategori: true,
                mahasiswa: { select: { nim: true } },
                dosen: { select: { nidn: true } },
              },
            },
          },
        },
        eksemplar: { select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } } },
      },
    }),
  ]);

  const activeMap = new Map<number, number>();
  for (const it of activeItems) {
    const id = it.peminjaman.anggotaId;
    activeMap.set(id, (activeMap.get(id) ?? 0) + 1);
  }

  const anggotaOptions: AnggotaOption[] = anggotaRows.map((a) => ({
    id: a.id,
    nama: a.nama,
    kategori: a.kategori as Kategori,
    status: a.status,
    identitas: a.mahasiswa?.nim ?? a.dosen?.nidn ?? '-',
    aturan: a.aturanPeminjaman as AturanDto,
    jumlahPinjamanAktif: activeMap.get(a.id) ?? 0,
  }));

  const eksemplarOptions: EksemplarOption[] = eksemplarRows.map((e) => ({
    id: e.id,
    lokasiRak: e.lokasiRak,
    bukuId: e.buku.id,
    judulBuku: e.buku.judul,
    isbn: e.buku.isbn,
  }));

  const initialRows: LoanRow[] = itemRows.map((it) => ({
    itemId: it.id,
    anggotaId: it.peminjaman.anggota.id,
    namaAnggota: it.peminjaman.anggota.nama,
    kategori: it.peminjaman.anggota.kategori as Kategori,
    identitas:
      it.peminjaman.anggota.mahasiswa?.nim ?? it.peminjaman.anggota.dosen?.nidn ?? '-',
    kodeEksemplar: it.eksemplarId,
    judulBuku: it.eksemplar.buku.judul,
    tanggalPinjam: it.peminjaman.tanggalPinjam.toISOString(),
    jatuhTempo: it.jatuhTempo.toISOString(),
    status: it.status,
  }));

  return (
    <PeminjamanClient
      initialAnggota={anggotaOptions}
      initialEksemplar={eksemplarOptions}
      initialRows={initialRows}
      nowMs={nowMsUtc()}
    />
  );
}

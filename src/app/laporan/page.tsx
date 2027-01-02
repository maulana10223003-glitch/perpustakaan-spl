import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireRole } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { todayYmd } from '@/lib/format';
import { FeatureDisabledCard } from '@/components/ui';
import type { ItemRowDto, Kategori } from '@/types/domain';
import { LaporanClient } from './laporan-client';

export const instant = false;

export default function LaporanPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <LaporanPageContent />
    </Suspense>
  );
}

async function LaporanPageContent() {
  await requireRole(['PUSTAKAWAN']);
  await connection();
  const config = loadProductConfig();

  if (!config.features.laporan) {
    return <FeatureDisabledCard featureName="Laporan Peminjaman" />;
  }

  const [peminjamanList, minPinjam] = await Promise.all([
    prisma.peminjaman.findMany({
      take: 200,
      orderBy: [{ tanggalPinjam: 'desc' }, { id: 'desc' }],
      include: {
        anggota: {
          select: {
            id: true,
            nama: true,
            kategori: true,
            mahasiswa: { select: { nim: true } },
            dosen: { select: { nidn: true } },
          },
        },
        itemPeminjaman: {
          orderBy: { id: 'asc' },
          include: {
            eksemplar: { select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } } },
            pengembalian: {
              select: { id: true, tanggalKembali: true, keterlambatanHari: true },
            },
            denda: { select: { id: true, nominal: true, status: true } },
          },
        },
      },
    }),
    prisma.peminjaman.aggregate({ _min: { tanggalPinjam: true } }),
  ]);

  const defaultDari = minPinjam._min.tanggalPinjam
    ? minPinjam._min.tanggalPinjam.toISOString().slice(0, 10)
    : todayYmd();
  const defaultSampai = todayYmd();

  const initialRows: ItemRowDto[] = [];
  for (const p of peminjamanList) {
    const identitas = p.anggota.mahasiswa?.nim ?? p.anggota.dosen?.nidn ?? '-';
    for (const it of p.itemPeminjaman) {
      initialRows.push({
        itemId: it.id,
        peminjamanId: p.id,
        anggotaId: p.anggota.id,
        namaAnggota: p.anggota.nama,
        kategori: p.anggota.kategori as Kategori,
        identitas,
        kodeEksemplar: it.eksemplarId,
        bukuId: it.eksemplar.buku.id,
        judulBuku: it.eksemplar.buku.judul,
        isbn: it.eksemplar.buku.isbn,
        tanggalPinjam: p.tanggalPinjam.toISOString(),
        jatuhTempo: it.jatuhTempo.toISOString(),
        tanggalKembali: it.pengembalian ? it.pengembalian.tanggalKembali.toISOString() : null,
        kondisi: null,
        keterlambatanHari: it.pengembalian?.keterlambatanHari ?? 0,
        dendaId: it.denda?.id ?? null,
        dendaNominal: it.denda?.nominal ?? 0,
        dendaStatus: it.denda?.status ?? null,
        status: it.status,
      });
    }
  }

  return (
    <LaporanClient
      initialRows={initialRows}
      initialDari={defaultDari}
      initialSampai={defaultSampai}
    />
  );
}

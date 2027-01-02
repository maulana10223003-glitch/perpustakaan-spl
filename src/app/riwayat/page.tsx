import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import type { ItemRowDto, Kategori } from '@/types/domain';
import { RiwayatClient } from './riwayat-client';

export const instant = false;

export default function RiwayatPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <RiwayatPageContent />
    </Suspense>
  );
}

async function RiwayatPageContent() {
  const session = await requireSession();
  await connection();
  const config = loadProductConfig();

  if (!config.features.riwayatPeminjaman) {
    return <FeatureDisabledCard featureName="Riwayat Peminjaman" />;
  }

  const isPustakawan = session.user.role === 'PUSTAKAWAN';
  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { anggotaId: true },
  });
  const scopeAnggotaId = isPustakawan ? null : (userRecord?.anggotaId ?? -1);

  const peminjamanList = await prisma.peminjaman.findMany({
    where: scopeAnggotaId !== null ? { anggotaId: scopeAnggotaId } : {},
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
          pengembalian: { select: { id: true, tanggalKembali: true, keterlambatanHari: true } },
          denda: { select: { id: true, nominal: true, status: true } },
        },
      },
    },
  });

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

  return <RiwayatClient initialRows={initialRows} isPustakawan={isPustakawan} />;
}

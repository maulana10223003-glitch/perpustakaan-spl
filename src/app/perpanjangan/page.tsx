import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { PerpanjanganClient, type RenewalRow } from './perpanjangan-client';
import type { Kategori } from '@/types/domain';

export const instant = false;

export default function PerpanjanganPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <PerpanjanganPageContent />
    </Suspense>
  );
}

async function PerpanjanganPageContent() {
  const session = await requireSession();
  await connection();
  const config = loadProductConfig();

  if (!config.features.perpanjangan) {
    return <FeatureDisabledCard featureName="Perpanjangan Pinjaman" />;
  }

  const isPustakawan = session.user.role === 'PUSTAKAWAN';
  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { anggotaId: true },
  });
  const scopeAnggotaId = isPustakawan ? null : (userRecord?.anggotaId ?? -1);

  const items = await prisma.itemPeminjaman.findMany({
    where: scopeAnggotaId !== null ? { peminjaman: { anggotaId: scopeAnggotaId } } : {},
    take: 500,
    orderBy: [{ id: 'desc' }],
    include: {
      peminjaman: {
        select: {
          tanggalPinjam: true,
          anggota: {
            select: {
              id: true,
              nama: true,
              kategori: true,
              aturanPeminjaman: { select: { lamaPinjamHari: true, maxPerpanjangan: true } },
              mahasiswa: { select: { nim: true } },
              dosen: { select: { nidn: true } },
            },
          },
        },
      },
      eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
      perpanjangan: {
        orderBy: [{ tanggalPerpanjangan: 'asc' }, { id: 'asc' }],
        select: { id: true, tanggalPerpanjangan: true, jatuhTempoBaru: true },
      },
    },
  });

  const initialRows: RenewalRow[] = items.map((it) => ({
    itemId: it.id,
    namaAnggota: it.peminjaman.anggota.nama,
    kategori: it.peminjaman.anggota.kategori as Kategori,
    identitas: it.peminjaman.anggota.mahasiswa?.nim ?? it.peminjaman.anggota.dosen?.nidn ?? '-',
    kodeEksemplar: it.eksemplarId,
    judulBuku: it.eksemplar.buku.judul,
    tanggalPinjam: it.peminjaman.tanggalPinjam.toISOString(),
    jatuhTempo: it.jatuhTempo.toISOString(),
    status: it.status,
    lamaPinjamHari: it.peminjaman.anggota.aturanPeminjaman.lamaPinjamHari,
    maxPerpanjangan: it.peminjaman.anggota.aturanPeminjaman.maxPerpanjangan,
    jumlahPerpanjangan: it.perpanjangan.length,
    riwayat: it.perpanjangan.map((p) => ({
      id: p.id,
      tanggalPerpanjangan: p.tanggalPerpanjangan.toISOString(),
      jatuhTempoBaru: p.jatuhTempoBaru.toISOString(),
    })),
  }));

  return <PerpanjanganClient initialRows={initialRows} isPustakawan={isPustakawan} />;
}

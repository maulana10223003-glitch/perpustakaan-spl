import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireRole } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { AnggotaClient } from './anggota-client';
import type { AnggotaDto, AturanDto, Kategori } from '@/types/domain';

export const instant = false;

export default function AnggotaPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <AnggotaPageContent />
    </Suspense>
  );
}

async function AnggotaPageContent() {
  await requireRole(['PUSTAKAWAN']);
  await connection();
  const config = loadProductConfig();

  if (!config.features.manajemenAnggota) {
    return <FeatureDisabledCard featureName="Manajemen Anggota" />;
  }

  const [aturan, anggotaRows, activeItems] = await Promise.all([
    prisma.aturanPeminjaman.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        kategori: true,
        maxBuku: true,
        lamaPinjamHari: true,
        maxPerpanjangan: true,
        tarifDendaPerHari: true,
      },
    }),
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
  ]);

  const activeCountMap = new Map<number, number>();
  for (const it of activeItems) {
    const id = it.peminjaman.anggotaId;
    activeCountMap.set(id, (activeCountMap.get(id) ?? 0) + 1);
  }

  const initialData: AnggotaDto[] = anggotaRows.map((a) => ({
    id: a.id,
    nama: a.nama,
    kategori: a.kategori as Kategori,
    email: a.email,
    status: a.status,
    identitas: a.mahasiswa?.nim ?? a.dosen?.nidn ?? null,
    aturanPeminjamanId: a.aturanPeminjamanId,
    aturanPeminjaman: a.aturanPeminjaman as AturanDto,
    jumlahPinjamanAktif: activeCountMap.get(a.id) ?? 0,
  }));

  return <AnggotaClient aturan={aturan as AturanDto[]} initialData={initialData} />;
}

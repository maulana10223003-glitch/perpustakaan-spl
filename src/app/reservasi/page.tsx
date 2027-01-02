import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { ReservasiClient, type ReservasiRow } from './reservasi-client';
import type { BukuDto, Kategori } from '@/types/domain';

export const instant = false;

export default function ReservasiPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <ReservasiPageContent />
    </Suspense>
  );
}

async function ReservasiPageContent() {
  const session = await requireSession();
  await connection();
  const config = loadProductConfig();

  if (!config.features.reservasi) {
    return <FeatureDisabledCard featureName="Reservasi Buku" />;
  }

  const isPustakawan = session.user.role === 'PUSTAKAWAN';
  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { anggotaId: true, anggota: { select: { nama: true, kategori: true, mahasiswa: { select: { nim: true } }, dosen: { select: { nidn: true } } } } },
  });
  const anggotaId = userRecord?.anggotaId ?? null;

  const [rowsDb, allMenunggu, bukuDb, activeItems] = await Promise.all([
    prisma.reservasi.findMany({
      where: isPustakawan ? {} : { anggotaId: anggotaId ?? -1 },
      orderBy: [{ tanggalAjuan: 'desc' }, { id: 'desc' }],
      include: {
        anggota: { select: { id: true, nama: true, kategori: true } },
        buku: { select: { id: true, judul: true, isbn: true } },
      },
    }),
    prisma.reservasi.findMany({
      where: { status: 'MENUNGGU' },
      orderBy: [{ tanggalAjuan: 'asc' }, { id: 'asc' }],
      select: { id: true, bukuId: true },
    }),
    prisma.buku.findMany({
      orderBy: { judul: 'asc' },
      select: {
        id: true,
        isbn: true,
        judul: true,
        penerbit: true,
        tahun: true,
        pengarang: { select: { id: true, nama: true } },
        eksemplar: { select: { status: true } },
      },
    }),
    prisma.itemPeminjaman.findMany({
      where: { status: { in: ['DIPINJAM', 'DIPERPANJANG'] } },
      orderBy: { jatuhTempo: 'asc' },
      select: { jatuhTempo: true, eksemplar: { select: { bukuId: true } } },
    }),
  ]);

  const antreanAwal: Record<string, number> = {};
  const antreanPerBukuAwal: Record<string, number> = {};
  for (const m of allMenunggu) {
    antreanPerBukuAwal[String(m.bukuId)] = (antreanPerBukuAwal[String(m.bukuId)] ?? 0) + 1;
    antreanAwal[String(m.id)] = antreanPerBukuAwal[String(m.bukuId)];
  }

  const estimasiAwal: Record<string, string> = {};
  for (const it of activeItems) {
    const key = String(it.eksemplar.bukuId);
    if (!estimasiAwal[key]) estimasiAwal[key] = it.jatuhTempo.toISOString();
  }

  const initialRows: ReservasiRow[] = rowsDb.map((r) => ({
    id: r.id,
    anggotaId: r.anggotaId,
    namaAnggota: r.anggota.nama,
    kategori: r.anggota.kategori as Kategori,
    bukuId: r.bukuId,
    judulBuku: r.buku.judul,
    isbn: r.buku.isbn,
    tanggalAjuan: r.tanggalAjuan.toISOString(),
    status: r.status,
  }));

  const bukuList: BukuDto[] = bukuDb.map((b) => ({
    id: b.id,
    isbn: b.isbn,
    judul: b.judul,
    penerbit: b.penerbit,
    tahun: b.tahun,
    pengarang: b.pengarang,
    jumlahEksemplar: b.eksemplar.length,
    jumlahTersedia: b.eksemplar.filter((e) => e.status === 'TERSEDIA').length,
  }));

  const anggotaInfo =
    !isPustakawan && anggotaId && userRecord?.anggota
      ? {
          id: anggotaId,
          nama: userRecord.anggota.nama,
          kategori: userRecord.anggota.kategori as Kategori,
          identitas:
            userRecord.anggota.mahasiswa?.nim ?? userRecord.anggota.dosen?.nidn ?? '-',
        }
      : null;

  return (
    <ReservasiClient
      initialRows={initialRows}
      bukuList={bukuList}
      isPustakawan={isPustakawan}
      anggotaInfo={anggotaInfo}
      antreanAwal={antreanAwal}
      antreanPerBukuAwal={antreanPerBukuAwal}
      estimasiAwal={estimasiAwal}
    />
  );
}

import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireRole } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { PengembalianClient, type ReturnRow } from './pengembalian-client';
import type { Kategori } from '@/types/domain';

export const instant = false;

export default function PengembalianPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <PengembalianPageContent />
    </Suspense>
  );
}

async function PengembalianPageContent() {
  await requireRole(['PUSTAKAWAN']);
  await connection();
  const config = loadProductConfig();

  if (!config.features.pengembalian) {
    return <FeatureDisabledCard featureName="Pengembalian Buku" />;
  }

  const items = await prisma.itemPeminjaman.findMany({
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
              aturanPeminjaman: { select: { tarifDendaPerHari: true } },
              mahasiswa: { select: { nim: true } },
              dosen: { select: { nidn: true } },
            },
          },
        },
      },
      eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
      pengembalian: {
        select: { id: true, tanggalKembali: true, kondisi: true, keterlambatanHari: true },
      },
      denda: { select: { id: true, nominal: true, status: true } },
    },
  });

  const initialRows: ReturnRow[] = items.map((it) => ({
    itemId: it.id,
    namaAnggota: it.peminjaman.anggota.nama,
    identitas: it.peminjaman.anggota.mahasiswa?.nim ?? it.peminjaman.anggota.dosen?.nidn ?? '-',
    kategori: it.peminjaman.anggota.kategori as Kategori,
    kodeEksemplar: it.eksemplarId,
    judulBuku: it.eksemplar.buku.judul,
    jatuhTempo: it.jatuhTempo.toISOString(),
    status: it.status,
    tarifDendaPerHari: it.peminjaman.anggota.aturanPeminjaman.tarifDendaPerHari,
    tanggalKembali: it.pengembalian ? it.pengembalian.tanggalKembali.toISOString() : null,
    kondisi: it.pengembalian ? it.pengembalian.kondisi : null,
    keterlambatanHari: it.pengembalian?.keterlambatanHari ?? 0,
    dendaId: it.denda?.id ?? null,
    dendaNominal: it.denda?.nominal ?? 0,
    dendaStatus: it.denda?.status ?? null,
  }));

  return (
    <PengembalianClient
      initialRows={initialRows}
      showDendaTable={config.features.pengelolaanDenda}
    />
  );
}

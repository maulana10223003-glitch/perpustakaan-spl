import { Suspense } from 'react';
import { connection } from 'next/server';
import { requireSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';
import { FeatureDisabledCard } from '@/components/ui';
import { KatalogClient } from './katalog-client';
import type { BukuDto } from '@/types/domain';

export const instant = false;

export default function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <KatalogPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function KatalogPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  await connection();
  const sp = await searchParams;
  const rawQ = sp.q;
  const initialQuery = Array.isArray(rawQ) ? (rawQ[0] ?? '') : (rawQ ?? '');

  const config = loadProductConfig();
  if (!config.features.katalogBukuEksemplar) {
    return <FeatureDisabledCard featureName="Katalog Buku & Eksemplar" />;
  }

  const bukuRows = await prisma.buku.findMany({
    orderBy: [{ judul: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      isbn: true,
      judul: true,
      penerbit: true,
      tahun: true,
      pengarang: { select: { id: true, nama: true }, orderBy: { nama: 'asc' } },
      eksemplar: { select: { status: true } },
    },
  });

  const initialData: BukuDto[] = bukuRows.map((b) => ({
    id: b.id,
    isbn: b.isbn,
    judul: b.judul,
    penerbit: b.penerbit,
    tahun: b.tahun,
    pengarang: b.pengarang,
    jumlahEksemplar: b.eksemplar.length,
    jumlahTersedia: b.eksemplar.filter((e) => e.status === 'TERSEDIA').length,
  }));

  return (
    <KatalogClient
      initialData={initialData}
      canManage={session.user.role === 'PUSTAKAWAN'}
      initialQuery={initialQuery}
    />
  );
}

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, parsePagination, requireAuth, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const createBukuSchema = z.object({
  isbn: z.string().trim().min(1, 'ISBN wajib diisi'),
  judul: z.string().trim().min(1, 'Judul wajib diisi'),
  penerbit: z.string().trim().min(1).optional().nullable(),
  tahun: z.number().int().min(0).max(3000).optional().nullable(),
  perpustakaanId: z.number().int().positive().optional(),
  pengarang: z.array(z.string().trim().min(1)).default([]),
  pengarangIds: z.array(z.number().int().positive()).default([]),
});

const bukuSelect = {
  id: true,
  isbn: true,
  judul: true,
  penerbit: true,
  tahun: true,
  perpustakaanId: true,
  pengarang: { select: { id: true, nama: true }, orderBy: { nama: 'asc' as const } },
  _count: { select: { eksemplar: true } },
} as const;

async function resolvePerpustakaanId(input?: number) {
  if (input) {
    const p = await prisma.perpustakaan.findUnique({ where: { id: input }, select: { id: true } });
    if (!p) throw new HttpError(400, 'INVALID_REFERENCE', 'Perpustakaan tidak ditemukan.');
    return input;
  }
  const first = await prisma.perpustakaan.findFirst({ select: { id: true }, orderBy: { id: 'asc' } });
  if (!first) {
    throw new HttpError(400, 'MISSING_REFERENCE', 'Data perpustakaan belum tersedia. Jalankan seed terlebih dahulu.');
  }
  return first.id;
}

async function resolvePengarangIds(names: string[], ids: number[]) {
  const resolved: { id: number }[] = [];
  for (const nama of names) {
    const existing = await prisma.pengarang.findFirst({
      where: { nama: { equals: nama, mode: 'insensitive' } },
      select: { id: true },
    });
    resolved.push(existing ?? (await prisma.pengarang.create({ data: { nama }, select: { id: true } })));
  }
  return [...new Set([...ids, ...resolved.map((r) => r.id)])].map((id) => ({ id }));
}

function serializeBuku(b: any) {
  const { _count, eksemplar, ...rest } = b;
  const jumlahTersedia = Array.isArray(eksemplar)
    ? eksemplar.filter((e: any) => e.status === 'TERSEDIA').length
    : undefined;
  return {
    ...rest,
    jumlahEksemplar: _count?.eksemplar ?? 0,
    ...(jumlahTersedia !== undefined ? { jumlahTersedia } : {}),
  };
}

// FR-KTG-03: pencarian katalog (semua user login).
export const GET = withApi(async (request: NextRequest) => {
  await requireAuth();

  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);
  const q = url.searchParams.get('q')?.trim();

  const where = q
    ? {
        OR: [
          { judul: { contains: q, mode: 'insensitive' as const } },
          { isbn: { contains: q, mode: 'insensitive' as const } },
          { penerbit: { contains: q, mode: 'insensitive' as const } },
          { pengarang: { some: { nama: { contains: q, mode: 'insensitive' as const } } } },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.buku.findMany({
      where,
      select: { ...bukuSelect, eksemplar: { select: { status: true } } },
      orderBy: [{ judul: 'asc' }, { id: 'asc' }],
      skip,
      take,
    }),
    prisma.buku.count({ where }),
  ]);

  return ok({
    data: items.map((b) => serializeBuku(b)),
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
});

// FR-KTG-01: tambah buku (pustakawan).
export const POST = withApi(async (request: NextRequest) => {
  await requireRole(['PUSTAKAWAN']);
  const body = createBukuSchema.parse(await parseJson(request));

  const perpustakaanId = await resolvePerpustakaanId(body.perpustakaanId);
  const pengarangConnect = await resolvePengarangIds(body.pengarang, body.pengarangIds);

  const created = await prisma.buku.create({
    data: {
      isbn: body.isbn,
      judul: body.judul,
      penerbit: body.penerbit ?? null,
      tahun: body.tahun ?? null,
      perpustakaanId,
      ...(pengarangConnect.length > 0 ? { pengarang: { connect: pengarangConnect } } : {}),
    },
    select: bukuSelect,
  });

  return ok({ data: serializeBuku(created) }, 201);
});

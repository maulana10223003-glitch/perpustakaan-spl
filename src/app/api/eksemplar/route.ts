import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const createEksemplarSchema = z.object({
  id: z.string().trim().min(1).optional(), // kode eksemplar (opsional, default cuid)
  bukuId: z.number().int().positive(),
  lokasiRak: z.string().trim().min(1).optional().nullable(),
  kondisi: z.enum(['BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT']).optional(),
  status: z.enum(['TERSEDIA', 'DIPINJAM', 'DIPESAN', 'RUSAK', 'HILANG']).optional(),
});

// FR-KTG-02: tambah eksemplar (pustakawan).
export const POST = withApi(async (request: NextRequest) => {
  await requireRole(['PUSTAKAWAN']);
  const body = createEksemplarSchema.parse(await parseJson(request));

  const buku = await prisma.buku.findUnique({ where: { id: body.bukuId }, select: { id: true } });
  if (!buku) throw new HttpError(400, 'INVALID_REFERENCE', 'Buku tidak ditemukan.');

  const created = await prisma.eksemplar.create({
    data: {
      ...(body.id ? { id: body.id } : {}),
      bukuId: body.bukuId,
      lokasiRak: body.lokasiRak ?? null,
      kondisi: body.kondisi ?? 'BAIK',
      status: body.status ?? 'TERSEDIA',
    },
    include: { buku: { select: { id: true, judul: true, isbn: true } } },
  });

  return ok({ data: created }, 201);
});

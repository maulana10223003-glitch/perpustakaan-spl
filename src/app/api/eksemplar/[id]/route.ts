import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const updateEksemplarSchema = z
  .object({
    lokasiRak: z.string().trim().min(1).optional().nullable(),
    kondisi: z.enum(['BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT']).optional(),
    status: z.enum(['TERSEDIA', 'DIPINJAM', 'DIPESAN', 'RUSAK', 'HILANG']).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Minimal satu field harus diubah.' });

// FR-KTG-02: ubah lokasi/kondisi/status eksemplar (pustakawan).
export const PUT = withApi(async (request: NextRequest, ctx: RouteContext<'/api/eksemplar/[id]'>) => {
  await requireRole(['PUSTAKAWAN']);
  const { id } = await ctx.params;
  const body = updateEksemplarSchema.parse(await parseJson(request));

  const existing = await prisma.eksemplar.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Eksemplar tidak ditemukan.');

  const updated = await prisma.eksemplar.update({
    where: { id },
    data: {
      ...(body.lokasiRak !== undefined ? { lokasiRak: body.lokasiRak } : {}),
      ...(body.kondisi !== undefined ? { kondisi: body.kondisi } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
    },
    include: { buku: { select: { id: true, judul: true, isbn: true } } },
  });

  return ok({ data: updated });
});

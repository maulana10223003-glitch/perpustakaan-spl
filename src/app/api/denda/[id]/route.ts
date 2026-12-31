import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const updateDendaSchema = z
  .object({
    jenis: z.enum(['KETERLAMBATAN', 'KEHILANGAN', 'KERUSAKAN']).optional(),
    nominal: z.number().int().min(0).optional(),
    status: z.enum(['BELUM_LUNAS', 'LUNAS']).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Minimal satu field harus diubah.' });

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID denda tidak valid.');
  return id;
}

// FR-DND-02: pustakawan ubah jenis/nominal/status denda.
export const PUT = withApi(async (request: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole(['PUSTAKAWAN']);
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  const body = updateDendaSchema.parse(await parseJson(request));

  const existing = await prisma.denda.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Denda tidak ditemukan.');

  const updated = await prisma.denda.update({
    where: { id },
    data: {
      ...(body.jenis !== undefined ? { jenis: body.jenis } : {}),
      ...(body.nominal !== undefined ? { nominal: body.nominal } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
    },
    include: {
      itemPeminjaman: {
        include: { peminjaman: { select: { anggotaId: true, anggota: { select: { nama: true } } } } },
      },
    },
  });

  return ok({ data: updated });
});

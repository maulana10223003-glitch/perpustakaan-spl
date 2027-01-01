import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireRole, withApi } from '@/lib/api';
import { withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

const updateReservasiSchema = z.object({
  status: z.enum(['MENUNGGU', 'SIAP_DIAMBIL', 'DIBATALKAN', 'SELESAI']),
});

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID reservasi tidak valid.');
  return id;
}

// FR-RSV-02: pustakawan update status reservasi.
async function handler(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await requireRole(['PUSTAKAWAN']);
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  const body = updateReservasiSchema.parse(await parseJson(request));

  const existing = await prisma.reservasi.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Reservasi tidak ditemukan.');

  const updated = await prisma.reservasi.update({
    where: { id },
    data: { status: body.status },
    include: {
      anggota: { select: { id: true, nama: true } },
      buku: { select: { id: true, judul: true } },
    },
  });

  return ok({ data: updated });
}

export const PUT = withFeature('reservasi', withApi(handler));

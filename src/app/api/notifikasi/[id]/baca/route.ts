import { NextRequest } from 'next/server';
import { HttpError, ok, requireAuthWithIdentity, withApi } from '@/lib/api';
import { withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID notifikasi tidak valid.');
  return id;
}

// FR-NTF-01: tandai notifikasi sudah dibaca.
async function handler(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireAuthWithIdentity();
  if (!user.anggotaId) throw new HttpError(403, 'FORBIDDEN', 'Akun ini tidak terhubung ke data anggota.');

  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);

  const notif = await prisma.notifikasi.findUnique({ where: { id }, select: { id: true, anggotaId: true } });
  if (!notif) throw new HttpError(404, 'NOT_FOUND', 'Notifikasi tidak ditemukan.');
  if (notif.anggotaId !== user.anggotaId) {
    throw new HttpError(403, 'FORBIDDEN', 'Anda tidak berhak mengakses notifikasi ini.');
  }

  const updated = await prisma.notifikasi.update({ where: { id }, data: { sudahDibaca: true } });
  return ok({ data: updated });
}

export const PUT = withFeature('notifikasiInApp', withApi(handler));

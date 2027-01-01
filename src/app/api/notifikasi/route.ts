import { NextRequest } from 'next/server';
import { HttpError, ok, parsePagination, requireAuthWithIdentity, withApi } from '@/lib/api';
import { withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

// FR-NTF-01: daftar notifikasi in-app milik anggota.
async function handler(request: NextRequest) {
  const user = await requireAuthWithIdentity();
  if (user.role === 'PUSTAKAWAN') {
    // Notifikasi saat ini dimodelkan untuk anggota.
    throw new HttpError(403, 'FORBIDDEN', 'Notifikasi in-app ditujukan untuk anggota.');
  }
  if (!user.anggotaId) throw new HttpError(403, 'FORBIDDEN', 'Akun ini tidak terhubung ke data anggota.');

  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);
  const unreadOnly = url.searchParams.get('unread') === 'true';

  const where = { anggotaId: user.anggotaId, ...(unreadOnly ? { sudahDibaca: false } : {}) };

  const [items, total] = await Promise.all([
    prisma.notifikasi.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.notifikasi.count({ where }),
  ]);

  return ok({ data: items, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
}

export const GET = withFeature('notifikasiInApp', withApi(handler));

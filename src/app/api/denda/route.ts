import { NextRequest } from 'next/server';
import { ok, parsePagination, requireAuthWithIdentity, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

// FR-DND-01/02: daftar denda. Pustakawan lihat semua; anggota lihat milik sendiri.
export const GET = withApi(async (request: NextRequest) => {
  const user = await requireAuthWithIdentity();
  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);
  const status = url.searchParams.get('status');

  const where = {
    ...(status === 'BELUM_LUNAS' || status === 'LUNAS' ? { status: status as 'BELUM_LUNAS' | 'LUNAS' } : {}),
    ...(user.role === 'PUSTAKAWAN'
      ? {}
      : { itemPeminjaman: { peminjaman: { anggotaId: user.anggotaId ?? -1 } } }),
  };

  const [items, total] = await Promise.all([
    prisma.denda.findMany({
      where,
      include: {
        itemPeminjaman: {
          include: {
            eksemplar: { select: { id: true, buku: { select: { id: true, judul: true } } } },
            peminjaman: { select: { id: true, anggotaId: true, anggota: { select: { id: true, nama: true } } } },
          },
        },
      },
      orderBy: [{ tanggalDicatat: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.denda.count({ where }),
  ]);

  return ok({
    data: items,
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
});

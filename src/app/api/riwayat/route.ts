import { NextRequest } from 'next/server';
import { ok, parsePagination, requireAuthWithIdentity, withApi } from '@/lib/api';
import { withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

// FR-RWT-01/02: riwayat peminjaman. Anggota: milik sendiri; Pustakawan: semua.
async function handler(request: NextRequest) {
  const user = await requireAuthWithIdentity();
  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);

  const where = user.role === 'PUSTAKAWAN' ? {} : { anggotaId: user.anggotaId ?? -1 };

  const [items, total] = await Promise.all([
    prisma.peminjaman.findMany({
      where,
      include: {
        anggota: { select: { id: true, nama: true, kategori: true } },
        pustakawan: { select: { id: true, nama: true } },
        itemPeminjaman: {
          include: {
            eksemplar: { select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } } },
            pengembalian: { select: { id: true, tanggalKembali: true, keterlambatanHari: true } },
            denda: { select: { id: true, nominal: true, status: true, jenis: true } },
            perpanjangan: { select: { id: true, jatuhTempoBaru: true, tanggalPerpanjangan: true } },
          },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: [{ tanggalPinjam: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.peminjaman.count({ where }),
  ]);

  return ok({ data: items, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
}

export const GET = withFeature('riwayatPeminjaman', withApi(handler));

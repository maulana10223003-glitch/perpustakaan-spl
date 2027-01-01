import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, parsePagination, requireAuthWithIdentity, requireRole, withApi } from '@/lib/api';
import { loadProductConfig, withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

const createReservasiSchema = z.object({
  bukuId: z.number().int().positive(),
});

// FR-RSV-01/02: daftar reservasi.
async function listHandler(request: NextRequest) {
  const user = await requireAuthWithIdentity();
  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);

  const where =
    user.role === 'PUSTAKAWAN'
      ? {}
      : { anggotaId: user.anggotaId ?? -1 };

  const [items, total] = await Promise.all([
    prisma.reservasi.findMany({
      where,
      include: {
        anggota: { select: { id: true, nama: true, kategori: true } },
        buku: { select: { id: true, judul: true, isbn: true } },
      },
      orderBy: [{ tanggalAjuan: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.reservasi.count({ where }),
  ]);

  return ok({ data: items, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
}

// FR-RSV-01: anggota ajukan reservasi (hanya jika semua eksemplar tidak tersedia).
async function createHandler(request: NextRequest) {
  const user = await requireAuthWithIdentity();
  if (user.role !== 'MAHASISWA' && user.role !== 'DOSEN') {
    // Pustakawan boleh dibuat jika perlu, tapi SRS menyebut anggota; batasi ke anggota.
    if (user.role !== 'PUSTAKAWAN') throw new HttpError(403, 'FORBIDDEN', 'Hanya anggota yang dapat mengajukan reservasi.');
  }
  const body = createReservasiSchema.parse(await parseJson(request));

  const anggotaId = user.anggotaId;
  if (!anggotaId) throw new HttpError(403, 'FORBIDDEN', 'Akun ini tidak terhubung ke data anggota.');

  const config = loadProductConfig();
  const notifEnabled = !!config.features.notifikasi && !!config.features.notifikasiInApp;

  const result = await prisma.$transaction(async (tx) => {
    const buku = await tx.buku.findUnique({
      where: { id: body.bukuId },
      include: { eksemplar: { select: { status: true } } },
    });
    if (!buku) throw new HttpError(404, 'NOT_FOUND', 'Buku tidak ditemukan.');

    const tersedia = buku.eksemplar.filter((e) => e.status === 'TERSEDIA').length;
    if (tersedia > 0) {
      throw new HttpError(400, 'BOOK_AVAILABLE', 'Buku masih tersedia; reservasi hanya untuk buku yang tidak tersedia.');
    }

    const existing = await tx.reservasi.findFirst({
      where: { anggotaId, bukuId: body.bukuId, status: 'MENUNGGU' },
      select: { id: true },
    });
    if (existing) {
      throw new HttpError(409, 'DUPLICATE_RESERVATION', 'Anda sudah memiliki reservasi aktif untuk buku ini.');
    }

    const reservasi = await tx.reservasi.create({
      data: { anggotaId, bukuId: body.bukuId, status: 'MENUNGGU' },
      include: {
        anggota: { select: { id: true, nama: true } },
        buku: { select: { id: true, judul: true, isbn: true } },
      },
    });

    if (notifEnabled) {
      await tx.notifikasi.create({
        data: {
          anggotaId,
          kanal: 'IN_APP',
          pesan: `Reservasi untuk "${buku.judul}" berhasil diajukan.`,
        },
      });
    }

    return reservasi;
  });

  return ok({ data: result }, 201);
}

export const GET = withFeature('reservasi', withApi(listHandler));
export const POST = withFeature('reservasi', withApi(createHandler));

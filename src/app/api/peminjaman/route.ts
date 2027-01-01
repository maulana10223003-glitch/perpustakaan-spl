import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, parsePagination, requireAuthWithIdentity, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { loadProductConfig } from '@/lib/config';

const createPeminjamanSchema = z
  .object({
    anggotaId: z.number().int().positive(),
    tanggalPinjam: z.string().trim().optional(), // YYYY-MM-DD
    items: z.array(z.object({ eksemplarId: z.string().trim().min(1) })).min(1).optional(),
    eksemplarId: z.string().trim().min(1).optional(), // kompatibilitas contoh SRS
  })
  .refine((d) => (d.items && d.items.length > 0) || !!d.eksemplarId, {
    message: 'Minimal satu eksemplar harus dipilih.',
  });

function parseTanggalPinjam(value?: string) {
  if (!value) return new Date();
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'INVALID_DATE', 'tanggalPinjam tidak valid.');
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

async function maybeNotifyAnggota(params: {
  anggotaId: number;
  pesan: string;
  enabled: boolean;
}) {
  if (!params.enabled) return;
  await prisma.notifikasi.create({
    data: {
      anggotaId: params.anggotaId,
      kanal: 'IN_APP',
      pesan: params.pesan,
    },
  });
}

// FR-PJM-01/02: daftar peminjaman (pustakawan).
export const GET = withApi(async (request: NextRequest) => {
  await requireRole(['PUSTAKAWAN']);
  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);
  const status = url.searchParams.get('status');

  const where = status
    ? { itemPeminjaman: { some: { status: status as any } } }
    : {};

  const [items, total] = await Promise.all([
    prisma.peminjaman.findMany({
      where,
      include: {
        anggota: { select: { id: true, nama: true, kategori: true } },
        pustakawan: { select: { id: true, nama: true } },
        itemPeminjaman: {
          include: {
            eksemplar: { select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } } },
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

  return ok({
    data: items,
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
});

// FR-PJM-01/02: catat peminjaman (pustakawan), atomik + validasi RB-01..03.
export const POST = withApi(async (request: NextRequest) => {
  const user = await requireAuthWithIdentity();
  if (user.role !== 'PUSTAKAWAN' || !user.pustakawanId) {
    throw new HttpError(403, 'FORBIDDEN', 'Hanya pustakawan yang dapat mencatat peminjaman.');
  }

  const body = createPeminjamanSchema.parse(await parseJson(request));
  const tanggalPinjam = parseTanggalPinjam(body.tanggalPinjam);
  const itemIds = [...new Set((body.items?.map((i) => i.eksemplarId) ?? [body.eksemplarId!]).filter(Boolean))];
  if (itemIds.length === 0) throw new HttpError(400, 'VALIDATION_ERROR', 'Minimal satu eksemplar harus dipilih.');

  const config = loadProductConfig();
  const notifEnabled = !!config.features.notifikasi && !!config.features.notifikasiInApp;

  const result = await prisma.$transaction(async (tx) => {
    const anggota = await tx.anggota.findUnique({
      where: { id: body.anggotaId },
      include: { aturanPeminjaman: true },
    });
    if (!anggota) throw new HttpError(404, 'NOT_FOUND', 'Anggota tidak ditemukan.');
    if (anggota.status !== 'AKTIF') {
      throw new HttpError(400, 'ANGGOTA_NONAKTIF', 'Anggota tidak aktif sehingga tidak dapat meminjam.');
    }

    const aktifCount = await tx.itemPeminjaman.count({
      where: {
        peminjaman: { anggotaId: anggota.id },
        status: { in: ['DIPINJAM', 'DIPERPANJANG'] },
      },
    });
    if (aktifCount + itemIds.length > anggota.aturanPeminjaman.maxBuku) {
      throw new HttpError(
        400,
        'QUOTA_EXCEEDED',
        `Batas maksimum pinjam adalah ${anggota.aturanPeminjaman.maxBuku} buku. Pinjaman aktif saat ini ${aktifCount}.`,
      );
    }

    const eksemplars = await tx.eksemplar.findMany({
      where: { id: { in: itemIds } },
      include: { buku: { select: { id: true, judul: true } } },
    });
    if (eksemplars.length !== itemIds.length) {
      const found = new Set(eksemplars.map((e) => e.id));
      const missing = itemIds.filter((id) => !found.has(id));
      throw new HttpError(404, 'EKSEMPLAR_NOT_FOUND', `Eksemplar tidak ditemukan: ${missing.join(', ')}`);
    }

    const notAvailable = eksemplars.filter((e) => e.status !== 'TERSEDIA');
    if (notAvailable.length > 0) {
      throw new HttpError(
        409,
        'EKSEMPLAR_NOT_AVAILABLE',
        `Eksemplar tidak tersedia: ${notAvailable.map((e) => e.id).join(', ')}.`,
      );
    }

    const jatuhTempo = addDays(tanggalPinjam, anggota.aturanPeminjaman.lamaPinjamHari);

    const peminjaman = await tx.peminjaman.create({
      data: {
        anggotaId: anggota.id,
        pustakawanId: user.pustakawanId!,
        tanggalPinjam,
        itemPeminjaman: {
          create: itemIds.map((eksemplarId) => ({
            eksemplarId,
            jatuhTempo,
            status: 'DIPINJAM',
          })),
        },
      },
      include: {
        anggota: { select: { id: true, nama: true, kategori: true } },
        pustakawan: { select: { id: true, nama: true } },
        itemPeminjaman: {
          include: { eksemplar: { select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } } } },
        },
      },
    });

    await tx.eksemplar.updateMany({
      where: { id: { in: itemIds } },
      data: { status: 'DIPINJAM' },
    });

    if (notifEnabled) {
      const judul = eksemplars.map((e) => e.buku.judul).join(', ');
      await tx.notifikasi.create({
        data: {
          anggotaId: anggota.id,
          kanal: 'IN_APP',
          pesan: `Peminjaman berhasil dicatat untuk: ${judul}. Jatuh tempo ${jatuhTempo.toISOString().slice(0, 10)}.`,
        },
      });
    }

    return { peminjaman, jatuhTempo };
  });

  return ok(
    {
      data: result.peminjaman,
      // field flat untuk kompatibilitas contoh SRS
      id: result.peminjaman.id,
      status: 'AKTIF',
      anggotaId: result.peminjaman.anggotaId,
      tanggalJatuhTempo: result.jatuhTempo.toISOString().slice(0, 10),
      statusEksemplar: 'DIPINJAM',
    },
    201,
  );
});

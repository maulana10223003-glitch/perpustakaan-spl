import { NextRequest } from 'next/server';
import { z } from 'zod';
import { ok, parseJson, requireRole, withApi, HttpError } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const updateAnggotaSchema = z
  .object({
    nama: z.string().trim().min(1).optional(),
    email: z.string().trim().email('Format email tidak valid').optional().nullable(),
    status: z.enum(['AKTIF', 'NONAKTIF', 'BLOKIR']).optional(),
    aturanPeminjamanId: z.number().int().positive().optional(),
    nim: z.string().trim().min(1).optional().nullable(),
    nidn: z.string().trim().min(1).optional().nullable(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Minimal satu field harus diubah.' });

const anggotaSelect = {
  id: true,
  nama: true,
  kategori: true,
  email: true,
  status: true,
  aturanPeminjamanId: true,
  aturanPeminjaman: {
    select: {
      id: true,
      kategori: true,
      maxBuku: true,
      lamaPinjamHari: true,
      maxPerpanjangan: true,
      tarifDendaPerHari: true,
    },
  },
  mahasiswa: { select: { nim: true } },
  dosen: { select: { nidn: true } },
} as const;

function serializeAnggota<T extends { mahasiswa: { nim: string } | null; dosen: { nidn: string } | null }>(
  anggota: T,
) {
  return {
    ...anggota,
    identitas: anggota.mahasiswa?.nim ?? anggota.dosen?.nidn ?? null,
  };
}

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID anggota tidak valid.');
  return id;
}

// FR-AGT-03: detail anggota.
export const GET = withApi(async (_request: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole(['PUSTAKAWAN']);
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);

  const anggota = await prisma.anggota.findUnique({
    where: { id },
    select: {
      ...anggotaSelect,
      peminjaman: {
        orderBy: { tanggalPinjam: 'desc' },
        take: 10,
        select: {
          id: true,
          tanggalPinjam: true,
          itemPeminjaman: {
            select: {
              id: true,
              status: true,
              jatuhTempo: true,
              eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
            },
          },
        },
      },
      _count: {
        select: {
          peminjaman: { where: { itemPeminjaman: { some: { status: { in: ['DIPINJAM', 'DIPERPANJANG'] } } } } },
          reservasi: { where: { status: 'MENUNGGU' } },
        },
      },
    },
  });

  if (!anggota) throw new HttpError(404, 'NOT_FOUND', 'Anggota tidak ditemukan.');

  return ok({
    data: {
      ...serializeAnggota(anggota),
      jumlahPinjamanAktif: anggota._count.peminjaman,
      jumlahReservasiMenunggu: anggota._count.reservasi,
      _count: undefined,
    },
  });
});

// FR-AGT-02: ubah data/status anggota.
export const PUT = withApi(async (request: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole(['PUSTAKAWAN']);
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  const body = updateAnggotaSchema.parse(await parseJson(request));

  const existing = await prisma.anggota.findUnique({
    where: { id },
    select: { id: true, kategori: true },
  });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Anggota tidak ditemukan.');

  if (existing.kategori === 'MAHASISWA' && body.nidn) {
    throw new HttpError(400, 'INVALID_FIELD', 'NIDN tidak berlaku untuk anggota mahasiswa.');
  }
  if (existing.kategori === 'DOSEN' && body.nim) {
    throw new HttpError(400, 'INVALID_FIELD', 'NIM tidak berlaku untuk anggota dosen.');
  }

  if (body.aturanPeminjamanId) {
    const aturan = await prisma.aturanPeminjaman.findUnique({ where: { id: body.aturanPeminjamanId } });
    if (!aturan) throw new HttpError(400, 'INVALID_REFERENCE', 'Aturan peminjaman tidak ditemukan.');
    if (aturan.kategori !== existing.kategori) {
      throw new HttpError(
        400,
        'INVALID_RULE_CATEGORY',
        `Aturan peminjaman kategori ${aturan.kategori} tidak sesuai dengan kategori anggota ${existing.kategori}.`,
      );
    }
  }

  const updated = await prisma.anggota.update({
    where: { id },
    data: {
      ...(body.nama !== undefined ? { nama: body.nama } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.aturanPeminjamanId !== undefined ? { aturanPeminjamanId: body.aturanPeminjamanId } : {}),
      ...(existing.kategori === 'MAHASISWA' && body.nim !== undefined && body.nim !== null
        ? { mahasiswa: { update: { nim: body.nim } } }
        : {}),
      ...(existing.kategori === 'DOSEN' && body.nidn !== undefined && body.nidn !== null
        ? { dosen: { update: { nidn: body.nidn } } }
        : {}),
    },
    select: anggotaSelect,
  });

  return ok({ data: serializeAnggota(updated) });
});

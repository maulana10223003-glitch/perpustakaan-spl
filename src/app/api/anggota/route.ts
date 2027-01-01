import { NextRequest } from 'next/server';
import { z } from 'zod';
import { ok, parseJson, parsePagination, requireRole, withApi, HttpError } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const createAnggotaSchema = z
  .object({
    nama: z.string().trim().min(1, 'Nama wajib diisi'),
    kategori: z.enum(['MAHASISWA', 'DOSEN']),
    email: z.string().trim().email('Format email tidak valid').optional().nullable(),
    status: z.enum(['AKTIF', 'NONAKTIF']).optional(),
    aturanPeminjamanId: z.number().int().positive(),
    nim: z.string().trim().min(1).optional().nullable(),
    nidn: z.string().trim().min(1).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kategori === 'MAHASISWA' && !data.nim) {
      ctx.addIssue({ code: 'custom', path: ['nim'], message: 'NIM wajib diisi untuk mahasiswa.' });
    }
    if (data.kategori === 'DOSEN' && !data.nidn) {
      ctx.addIssue({ code: 'custom', path: ['nidn'], message: 'NIDN wajib diisi untuk dosen.' });
    }
    if (data.kategori === 'MAHASISWA' && data.nidn) {
      ctx.addIssue({ code: 'custom', path: ['nidn'], message: 'NIDN tidak berlaku untuk mahasiswa.' });
    }
    if (data.kategori === 'DOSEN' && data.nim) {
      ctx.addIssue({ code: 'custom', path: ['nim'], message: 'NIM tidak berlaku untuk dosen.' });
    }
  });

const aturanSelect = {
  id: true,
  kategori: true,
  maxBuku: true,
  lamaPinjamHari: true,
  maxPerpanjangan: true,
  tarifDendaPerHari: true,
} as const;

const anggotaSelect = {
  id: true,
  nama: true,
  kategori: true,
  email: true,
  status: true,
  aturanPeminjamanId: true,
  aturanPeminjaman: { select: aturanSelect },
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

// FR-AGT-03: Pustakawan dapat melihat daftar anggota.
export const GET = withApi(async (request: NextRequest) => {
  await requireRole(['PUSTAKAWAN']);

  const url = new URL(request.url);
  const { page, pageSize, skip, take } = parsePagination(url);
  const q = url.searchParams.get('q')?.trim();
  const kategori = url.searchParams.get('kategori');
  const status = url.searchParams.get('status');

  const where = {
    ...(q
      ? {
          OR: [
            { nama: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
            { mahasiswa: { nim: { contains: q, mode: 'insensitive' as const } } },
            { dosen: { nidn: { contains: q, mode: 'insensitive' as const } } },
          ],
        }
      : {}),
    ...(kategori === 'MAHASISWA' || kategori === 'DOSEN'
      ? { kategori: kategori as 'MAHASISWA' | 'DOSEN' }
      : {}),
    ...(status === 'AKTIF' || status === 'NONAKTIF' || status === 'BLOKIR'
      ? { status: status as 'AKTIF' | 'NONAKTIF' | 'BLOKIR' }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.anggota.findMany({
      where,
      select: {
        ...anggotaSelect,
        _count: {
          select: {
            peminjaman: { where: { itemPeminjaman: { some: { status: { in: ['DIPINJAM', 'DIPERPANJANG'] } } } } },
          },
        },
      },
      orderBy: [{ nama: 'asc' }, { id: 'asc' }],
      skip,
      take,
    }),
    prisma.anggota.count({ where }),
  ]);

  return ok({
    data: items.map((item) => {
      const { _count, ...rest } = item;
      return {
        ...serializeAnggota(rest),
        jumlahPinjamanAktif: _count.peminjaman,
      };
    }),
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
});

// FR-AGT-01: Pustakawan mendaftarkan anggota baru.
export const POST = withApi(async (request: NextRequest) => {
  await requireRole(['PUSTAKAWAN']);
  const body = createAnggotaSchema.parse(await parseJson(request));

  const aturan = await prisma.aturanPeminjaman.findUnique({ where: { id: body.aturanPeminjamanId } });
  if (!aturan) {
    throw new HttpError(400, 'INVALID_REFERENCE', 'Aturan peminjaman tidak ditemukan.');
  }
  if (aturan.kategori !== body.kategori) {
    throw new HttpError(
      400,
      'INVALID_RULE_CATEGORY',
      `Aturan peminjaman kategori ${aturan.kategori} tidak sesuai dengan kategori anggota ${body.kategori}.`,
    );
  }

  const created = await prisma.anggota.create({
    data: {
      nama: body.nama,
      kategori: body.kategori,
      email: body.email ?? null,
      status: body.status ?? 'AKTIF',
      aturanPeminjamanId: body.aturanPeminjamanId,
      mahasiswa: body.kategori === 'MAHASISWA' ? { create: { nim: body.nim! } } : undefined,
      dosen: body.kategori === 'DOSEN' ? { create: { nidn: body.nidn! } } : undefined,
    },
    select: anggotaSelect,
  });

  return ok({ data: serializeAnggota(created) }, 201);
});

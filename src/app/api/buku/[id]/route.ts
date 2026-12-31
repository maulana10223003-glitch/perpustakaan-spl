import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireAuth, requireRole, withApi } from '@/lib/api';
import { prisma } from '@/lib/prisma';

const updateBukuSchema = z
  .object({
    isbn: z.string().trim().min(1).optional(),
    judul: z.string().trim().min(1).optional(),
    penerbit: z.string().trim().min(1).optional().nullable(),
    tahun: z.number().int().min(0).max(3000).optional().nullable(),
    pengarang: z.array(z.string().trim().min(1)).optional(),
    pengarangIds: z.array(z.number().int().positive()).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Minimal satu field harus diubah.' });

const bukuSelect = {
  id: true,
  isbn: true,
  judul: true,
  penerbit: true,
  tahun: true,
  perpustakaanId: true,
  pengarang: { select: { id: true, nama: true }, orderBy: { nama: 'asc' as const } },
  eksemplar: {
    select: { id: true, lokasiRak: true, kondisi: true, status: true },
    orderBy: { id: 'asc' as const },
  },
  _count: { select: { eksemplar: true } },
} as const;

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID buku tidak valid.');
  return id;
}

async function resolvePengarangIds(names: string[], ids: number[]) {
  const resolved: { id: number }[] = [];
  for (const nama of names) {
    const existing = await prisma.pengarang.findFirst({
      where: { nama: { equals: nama, mode: 'insensitive' } },
      select: { id: true },
    });
    resolved.push(existing ?? (await prisma.pengarang.create({ data: { nama }, select: { id: true } })));
  }
  return [...new Set([...ids, ...resolved.map((r) => r.id)])].map((id) => ({ id }));
}

function serialize(b: any) {
  const { _count, eksemplar, ...rest } = b;
  return {
    ...rest,
    jumlahEksemplar: _count?.eksemplar ?? 0,
    jumlahTersedia: Array.isArray(eksemplar) ? eksemplar.filter((e: any) => e.status === 'TERSEDIA').length : 0,
    eksemplar,
  };
}

// FR-KTG-03: detail buku.
export const GET = withApi(async (_request: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireAuth();
  const { id } = await ctx.params;
  const buku = await prisma.buku.findUnique({ where: { id: parseId(id) }, select: bukuSelect });
  if (!buku) throw new HttpError(404, 'NOT_FOUND', 'Buku tidak ditemukan.');
  return ok({ data: serialize(buku) });
});

// FR-KTG-01: ubah buku/pengarang (pustakawan).
export const PUT = withApi(async (request: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  await requireRole(['PUSTAKAWAN']);
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  const body = updateBukuSchema.parse(await parseJson(request));

  const existing = await prisma.buku.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Buku tidak ditemukan.');

  const pengarangSet =
    body.pengarang !== undefined || body.pengarangIds !== undefined
      ? await resolvePengarangIds(body.pengarang ?? [], body.pengarangIds ?? [])
      : undefined;

  const updated = await prisma.buku.update({
    where: { id },
    data: {
      ...(body.isbn !== undefined ? { isbn: body.isbn } : {}),
      ...(body.judul !== undefined ? { judul: body.judul } : {}),
      ...(body.penerbit !== undefined ? { penerbit: body.penerbit } : {}),
      ...(body.tahun !== undefined ? { tahun: body.tahun } : {}),
      ...(pengarangSet ? { pengarang: { set: pengarangSet } } : {}),
    },
    select: bukuSelect,
  });

  return ok({ data: serialize(updated) });
});

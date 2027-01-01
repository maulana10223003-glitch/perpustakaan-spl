import { NextRequest } from 'next/server';
import { HttpError, ok, requireRole, withApi } from '@/lib/api';
import { withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

function parseDateParam(value: string | null, name: string) {
  if (!value) throw new HttpError(400, 'INVALID_DATE', `Parameter ${name} wajib diisi (YYYY-MM-DD).`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'INVALID_DATE', `Parameter ${name} tidak valid.`);
  return d;
}

// FR-LPR-01: rekap laporan peminjaman & denda per rentang tanggal (pustakawan).
async function handler(request: NextRequest) {
  await requireRole(['PUSTAKAWAN']);
  const url = new URL(request.url);
  const dari = parseDateParam(url.searchParams.get('dari'), 'dari');
  const sampai = parseDateParam(url.searchParams.get('sampai'), 'sampai');
  // inklusif sampai akhir hari
  const sampaiEnd = new Date(sampai);
  sampaiEnd.setHours(23, 59, 59, 999);
  if (dari > sampaiEnd) throw new HttpError(400, 'INVALID_RANGE', 'Rentang tanggal tidak valid.');

  const [totalPeminjaman, totalPengembalian, dendaAgg, dendaLunasAgg, topBuku, terlambat] = await Promise.all([
    prisma.peminjaman.count({ where: { tanggalPinjam: { gte: dari, lte: sampaiEnd } } }),
    prisma.pengembalian.count({ where: { tanggalKembali: { gte: dari, lte: sampaiEnd } } }),
    prisma.denda.aggregate({
      _sum: { nominal: true },
      _count: { _all: true },
      where: { tanggalDicatat: { gte: dari, lte: sampaiEnd } },
    }),
    prisma.denda.aggregate({
      _sum: { nominal: true },
      _count: { _all: true },
      where: { tanggalDicatat: { gte: dari, lte: sampaiEnd }, status: 'LUNAS' },
    }),
    prisma.itemPeminjaman.groupBy({
      by: ['eksemplarId'],
      where: { peminjaman: { tanggalPinjam: { gte: dari, lte: sampaiEnd } } },
      _count: { eksemplarId: true },
      orderBy: { _count: { eksemplarId: 'desc' } },
      take: 5,
    }),
    prisma.pengembalian.count({
      where: { tanggalKembali: { gte: dari, lte: sampaiEnd }, keterlambatanHari: { gt: 0 } },
    }),
  ]);

  // Lengkapi top buku dengan judul.
  const eksemplarIds = topBuku.map((t) => t.eksemplarId);
  const eksemplars = eksemplarIds.length
    ? await prisma.eksemplar.findMany({
        where: { id: { in: eksemplarIds } },
        select: { id: true, buku: { select: { id: true, judul: true, isbn: true } } },
      })
    : [];
  const byEks = new Map(eksemplars.map((e) => [e.id, e]));

  return ok({
    data: {
      periode: { dari: dari.toISOString().slice(0, 10), sampai: sampai.toISOString().slice(0, 10) },
      ringkasan: {
        totalPeminjaman,
        totalPengembalian,
        totalDenda: dendaAgg._sum.nominal ?? 0,
        jumlahDenda: dendaAgg._count._all,
        totalDendaLunas: dendaLunasAgg._sum.nominal ?? 0,
        jumlahDendaLunas: dendaLunasAgg._count._all,
        totalKeterlambatan: terlambat,
      },
      topBuku: topBuku.map((t) => ({
        eksemplarId: t.eksemplarId,
        jumlahPeminjaman: t._count.eksemplarId,
        buku: byEks.get(t.eksemplarId)?.buku ?? null,
      })),
    },
  });
}

export const GET = withFeature('laporan', withApi(handler));

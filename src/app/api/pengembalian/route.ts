import { NextRequest } from 'next/server';
import { z } from 'zod';
import { HttpError, ok, parseJson, requireAuthWithIdentity, withApi } from '@/lib/api';
import { loadProductConfig } from '@/lib/config';
import { prisma } from '@/lib/prisma';

const createPengembalianSchema = z.object({
  itemPeminjamanId: z.number().int().positive(),
  tanggalKembali: z.string().trim().optional(), // YYYY-MM-DD
  kondisi: z.enum(['BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT']).default('BAIK'),
});

function parseDate(value?: string) {
  if (!value) return new Date();
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'INVALID_DATE', 'tanggalKembali tidak valid.');
  return d;
}

function diffDaysLate(due: Date, returned: Date) {
  const a = new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate()));
  const b = new Date(Date.UTC(returned.getUTCFullYear(), returned.getUTCMonth(), returned.getUTCDate()));
  const ms = b.getTime() - a.getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

// FR-KMB-01 + FR-DND-01: catat pengembalian, update status, hitung denda keterlambatan.
export const POST = withApi(async (request: NextRequest) => {
  const user = await requireAuthWithIdentity();
  if (user.role !== 'PUSTAKAWAN' || !user.pustakawanId) {
    throw new HttpError(403, 'FORBIDDEN', 'Hanya pustakawan yang dapat mencatat pengembalian.');
  }

  const body = createPengembalianSchema.parse(await parseJson(request));
  const tanggalKembali = parseDate(body.tanggalKembali);
  const config = loadProductConfig();
  const notifEnabled = !!config.features.notifikasi && !!config.features.notifikasiInApp;

  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.itemPeminjaman.findUnique({
      where: { id: body.itemPeminjamanId },
      include: {
        peminjaman: { include: { anggota: { include: { aturanPeminjaman: true } } } },
        pengembalian: true,
        denda: true,
        eksemplar: { include: { buku: { select: { judul: true } } } },
      },
    });

    if (!item) throw new HttpError(404, 'NOT_FOUND', 'Item peminjaman tidak ditemukan.');
    if (item.pengembalian) throw new HttpError(409, 'ALREADY_RETURNED', 'Item peminjaman ini sudah dikembalikan.');
    if (!['DIPINJAM', 'DIPERPANJANG'].includes(item.status)) {
      throw new HttpError(409, 'INVALID_ITEM_STATUS', `Item peminjaman berstatus ${item.status} dan tidak dapat dikembalikan.`);
    }

    const keterlambatanHari = diffDaysLate(item.jatuhTempo, tanggalKembali);
    const statusEksemplar = body.kondisi === 'BAIK' ? 'TERSEDIA' : 'RUSAK';

    const pengembalian = await tx.pengembalian.create({
      data: {
        itemPeminjamanId: item.id,
        pustakawanId: user.pustakawanId!,
        tanggalKembali,
        kondisi: body.kondisi,
        keterlambatanHari,
      },
    });

    await tx.itemPeminjaman.update({
      where: { id: item.id },
      data: { status: 'KEMBALI' },
    });

    await tx.eksemplar.update({
      where: { id: item.eksemplarId },
      data: { status: statusEksemplar, kondisi: body.kondisi },
    });

    let denda = null as null | Awaited<ReturnType<typeof tx.denda.create>>;
    if (keterlambatanHari > 0) {
      const nominal = keterlambatanHari * item.peminjaman.anggota.aturanPeminjaman.tarifDendaPerHari;
      if (item.denda) {
        denda = await tx.denda.update({
          where: { id: item.denda.id },
          data: {
            jenis: 'KETERLAMBATAN',
            nominal,
            aturanPeminjamanId: item.peminjaman.anggota.aturanPeminjamanId,
          },
        });
      } else {
        denda = await tx.denda.create({
          data: {
            itemPeminjamanId: item.id,
            aturanPeminjamanId: item.peminjaman.anggota.aturanPeminjamanId,
            jenis: 'KETERLAMBATAN',
            nominal,
            status: 'BELUM_LUNAS',
          },
        });
      }
    }

    if (notifEnabled) {
      const parts = [`Pengembalian "${item.eksemplar.buku.judul}" dicatat.`];
      if (denda) parts.push(`Denda keterlambatan Rp ${denda.nominal} (${keterlambatanHari} hari).`);
      await tx.notifikasi.create({
        data: {
          anggotaId: item.peminjaman.anggotaId,
          kanal: 'IN_APP',
          pesan: parts.join(' '),
        },
      });
    }

    return { pengembalian, denda, keterlambatanHari, statusEksemplar, itemPeminjamanId: item.id };
  });

  return ok({ data: result }, 201);
});

import { NextRequest } from 'next/server';
import { HttpError, ok, requireAuthWithIdentity, withApi } from '@/lib/api';
import { loadProductConfig, withFeature } from '@/lib/config';
import { prisma } from '@/lib/prisma';

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_ID', 'ID item peminjaman tidak valid.');
  return id;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// FR-PRP-01/02: perpanjangan item peminjaman (fitur variabel).
async function handler(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireAuthWithIdentity();
  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);

  const config = loadProductConfig();
  const notifEnabled = !!config.features.notifikasi && !!config.features.notifikasiInApp;

  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.itemPeminjaman.findUnique({
      where: { id },
      include: {
        peminjaman: { include: { anggota: { include: { aturanPeminjaman: true } } } },
        _count: { select: { perpanjangan: true } },
        eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
      },
    });
    if (!item) throw new HttpError(404, 'NOT_FOUND', 'Item peminjaman tidak ditemukan.');

    // Anggota hanya boleh perpanjang miliknya; pustakawan boleh.
    if (user.role !== 'PUSTAKAWAN' && item.peminjaman.anggotaId !== user.anggotaId) {
      throw new HttpError(403, 'FORBIDDEN', 'Anda tidak berhak memperpanjang item peminjaman ini.');
    }
    if (!['DIPINJAM', 'DIPERPANJANG'].includes(item.status)) {
      throw new HttpError(409, 'INVALID_ITEM_STATUS', `Item berstatus ${item.status} sehingga tidak dapat diperpanjang.`);
    }

    const now = new Date();
    if (item.jatuhTempo < now) {
      throw new HttpError(400, 'OVERDUE', 'Perpanjangan tidak dapat dilakukan karena sudah melewati jatuh tempo.');
    }

    const max = item.peminjaman.anggota.aturanPeminjaman.maxPerpanjangan;
    if (item._count.perpanjangan >= max) {
      throw new HttpError(400, 'RENEWAL_LIMIT', `Batas perpanjangan sudah tercapai (maksimal ${max} kali).`);
    }

    const jatuhTempoBaru = addDays(item.jatuhTempo, item.peminjaman.anggota.aturanPeminjaman.lamaPinjamHari);

    const perpanjangan = await tx.perpanjangan.create({
      data: {
        itemPeminjamanId: item.id,
        jatuhTempoBaru,
      },
    });

    const updated = await tx.itemPeminjaman.update({
      where: { id: item.id },
      data: { jatuhTempo: jatuhTempoBaru, status: 'DIPERPANJANG' },
      include: {
        eksemplar: { select: { id: true, buku: { select: { id: true, judul: true } } } },
      },
    });

    if (notifEnabled) {
      await tx.notifikasi.create({
        data: {
          anggotaId: item.peminjaman.anggotaId,
          kanal: 'IN_APP',
          pesan: `Perpanjangan "${item.eksemplar.buku.judul}" berhasil. Jatuh tempo baru ${jatuhTempoBaru.toISOString().slice(0, 10)}.`,
        },
      });
    }

    return { itemPeminjaman: updated, perpanjangan };
  });

  return ok({ data: result });
}

export const POST = withFeature('perpanjangan', withApi(handler));

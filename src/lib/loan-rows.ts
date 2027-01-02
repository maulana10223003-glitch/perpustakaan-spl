import type { ItemRowDto, Kategori } from '@/types/domain';

export type LoanGroup = 'Selesai' | 'Aktif' | 'Terlambat';

export function loanGroup(
  item: Pick<ItemRowDto, 'status' | 'tanggalKembali' | 'jatuhTempo'>,
  now: number = Date.now(),
): LoanGroup {
  if (item.status === 'KEMBALI' || item.tanggalKembali) return 'Selesai';
  if (new Date(item.jatuhTempo).getTime() < now) return 'Terlambat';
  return 'Aktif';
}

export type RiwayatPeminjamanApi = {
  id: number;
  tanggalPinjam: string;
  anggota: { id: number; nama: string; kategori: Kategori };
  itemPeminjaman: {
    id: number;
    eksemplarId: string;
    jatuhTempo: string;
    status: string;
    eksemplar: { id: string; buku: { id: number; judul: string; isbn: string } };
    pengembalian: { id: number; tanggalKembali: string; keterlambatanHari: number } | null;
    denda: { id: number; nominal: number; status: string; jenis?: string } | null;
  }[];
};

export function flattenRiwayatPeminjaman(
  list: RiwayatPeminjamanApi[],
  identitasMap: Map<number, string>,
): ItemRowDto[] {
  const out: ItemRowDto[] = [];
  for (const p of list) {
    for (const it of p.itemPeminjaman) {
      out.push({
        itemId: it.id,
        peminjamanId: p.id,
        anggotaId: p.anggota.id,
        namaAnggota: p.anggota.nama,
        kategori: p.anggota.kategori,
        identitas: identitasMap.get(p.anggota.id) ?? '-',
        kodeEksemplar: it.eksemplarId,
        bukuId: it.eksemplar.buku.id,
        judulBuku: it.eksemplar.buku.judul,
        isbn: it.eksemplar.buku.isbn,
        tanggalPinjam: p.tanggalPinjam,
        jatuhTempo: it.jatuhTempo,
        tanggalKembali: it.pengembalian ? it.pengembalian.tanggalKembali : null,
        kondisi: null,
        keterlambatanHari: it.pengembalian?.keterlambatanHari ?? 0,
        dendaId: it.denda?.id ?? null,
        dendaNominal: it.denda?.nominal ?? 0,
        dendaStatus: it.denda?.status ?? null,
        status: it.status,
      });
    }
  }
  return out.sort(
    (a, b) =>
      new Date(b.tanggalPinjam).getTime() - new Date(a.tanggalPinjam).getTime() ||
      b.itemId - a.itemId,
  );
}

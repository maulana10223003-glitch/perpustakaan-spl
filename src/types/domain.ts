export type Kategori = 'MAHASISWA' | 'DOSEN';
export type RoleName = 'PUSTAKAWAN' | 'MAHASISWA' | 'DOSEN';

export type AturanDto = {
  id: number;
  kategori: Kategori;
  maxBuku: number;
  lamaPinjamHari: number;
  maxPerpanjangan: number;
  tarifDendaPerHari: number;
};

export type AnggotaDto = {
  id: number;
  nama: string;
  kategori: Kategori;
  email: string | null;
  status: string;
  identitas: string | null;
  aturanPeminjamanId: number;
  aturanPeminjaman: AturanDto;
  jumlahPinjamanAktif: number;
};

export type BukuDto = {
  id: number;
  isbn: string;
  judul: string;
  penerbit: string | null;
  tahun: number | null;
  pengarang: { id: number; nama: string }[];
  jumlahEksemplar: number;
  jumlahTersedia: number;
};

export type ItemRowDto = {
  itemId: number;
  peminjamanId: number;
  anggotaId: number;
  namaAnggota: string;
  kategori: Kategori;
  identitas: string;
  kodeEksemplar: string;
  bukuId: number;
  judulBuku: string;
  isbn: string;
  tanggalPinjam: string;
  jatuhTempo: string;
  tanggalKembali: string | null;
  kondisi: string | null;
  keterlambatanHari: number;
  dendaId: number | null;
  dendaNominal: number;
  dendaStatus: string | null;
  status: string;
};

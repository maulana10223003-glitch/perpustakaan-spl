import { PrismaClient, type Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Demo123!';

async function main() {
  // Seed idempotent: kosongkan data demo urutan anak -> induk
  await prisma.user.deleteMany();
  await prisma.notifikasi.deleteMany();
  await prisma.denda.deleteMany();
  await prisma.pengembalian.deleteMany();
  await prisma.perpanjangan.deleteMany();
  await prisma.itemPeminjaman.deleteMany();
  await prisma.peminjaman.deleteMany();
  await prisma.reservasi.deleteMany();
  await prisma.eksemplar.deleteMany();
  await prisma.buku.deleteMany();
  await prisma.pengarang.deleteMany();
  await prisma.mahasiswa.deleteMany();
  await prisma.dosen.deleteMany();
  await prisma.anggota.deleteMany();
  await prisma.aturanPeminjaman.deleteMany();
  await prisma.pustakawan.deleteMany();
  await prisma.perpustakaan.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const perpustakaan = await prisma.perpustakaan.create({
    data: {
      nama: 'Perpustakaan Universitas Cipasung',
      alamat: 'Tasikmalaya, Jawa Barat',
    },
  });

  const aturanMahasiswa = await prisma.aturanPeminjaman.create({
    data: {
      kategori: 'MAHASISWA',
      maxBuku: 5,
      lamaPinjamHari: 14,
      maxPerpanjangan: 2,
      tarifDendaPerHari: 2000,
      perpustakaanId: perpustakaan.id,
    },
  });

  const aturanDosen = await prisma.aturanPeminjaman.create({
    data: {
      kategori: 'DOSEN',
      maxBuku: 10,
      lamaPinjamHari: 30,
      maxPerpanjangan: 3,
      tarifDendaPerHari: 2000,
      perpustakaanId: perpustakaan.id,
    },
  });

  const pustakawan = await prisma.pustakawan.create({
    data: {
      nama: 'Siti Pustakawan',
      nip: '198801012020011001',
      perpustakaanId: perpustakaan.id,
    },
  });

  // NIM/NIDN demo sengaja fiktif agar tidak tercampur dengan identitas anggota tim.
  const anggotaMahasiswa = await prisma.anggota.create({
    data: {
      nama: 'Budi Mahasiswa',
      kategori: 'MAHASISWA',
      email: 'mahasiswa@demo.local',
      aturanPeminjamanId: aturanMahasiswa.id,
      mahasiswa: { create: { nim: '10224001' } },
    },
  });

  const anggotaDosen = await prisma.anggota.create({
    data: {
      nama: 'Dr. Andi Dosen',
      kategori: 'DOSEN',
      email: 'dosen@demo.local',
      aturanPeminjamanId: aturanDosen.id,
      dosen: { create: { nidn: '0012345678' } },
    },
  });

  const anggotaMahasiswa2 = await prisma.anggota.create({
    data: {
      nama: 'Sari Mahasiswa',
      kategori: 'MAHASISWA',
      aturanPeminjamanId: aturanMahasiswa.id,
      mahasiswa: { create: { nim: '10224002' } },
    },
  });

  const akunDemo: Array<{ email: string; role: Role; anggotaId?: number; pustakawanId?: number }> = [
    { email: 'pustakawan@demo.local', role: 'PUSTAKAWAN', pustakawanId: pustakawan.id },
    { email: 'mahasiswa@demo.local', role: 'MAHASISWA', anggotaId: anggotaMahasiswa.id },
    { email: 'dosen@demo.local', role: 'DOSEN', anggotaId: anggotaDosen.id },
  ];

  for (const akun of akunDemo) {
    await prisma.user.create({
      data: { passwordHash, ...akun },
    });
  }

  const pengarang1 = await prisma.pengarang.create({ data: { nama: 'S. R. Ranganathan' } });
  const pengarang2 = await prisma.pengarang.create({ data: { nama: 'Elnadi' } });

  const buku1 = await prisma.buku.create({
    data: {
      isbn: '978-602-1234-56-1',
      judul: 'The Five Laws of Library Science',
      penerbit: 'Madras Library Association',
      tahun: 1931,
      perpustakaanId: perpustakaan.id,
      pengarang: { connect: [{ id: pengarang1.id }] },
    },
  });

  const buku2 = await prisma.buku.create({
    data: {
      isbn: '978-602-1234-56-2',
      judul: 'Revitalisasi Layanan Sirkulasi Perguruan Tinggi',
      penerbit: 'UPT Perpustakaan',
      tahun: 2022,
      perpustakaanId: perpustakaan.id,
      pengarang: { connect: [{ id: pengarang2.id }] },
    },
  });

  const eksemplar1 = await prisma.eksemplar.create({
    data: { id: 'EKS-001', bukuId: buku1.id, lokasiRak: 'Rak A-01', status: 'DIPINJAM' },
  });
  const eksemplar2 = await prisma.eksemplar.create({
    data: { id: 'EKS-002', bukuId: buku1.id, lokasiRak: 'Rak A-01' },
  });
  const eksemplar3 = await prisma.eksemplar.create({
    data: { id: 'EKS-003', bukuId: buku2.id, lokasiRak: 'Rak B-02', status: 'DIPINJAM' },
  });
  await prisma.eksemplar.create({
    data: { id: 'EKS-004', bukuId: buku2.id, lokasiRak: 'Rak B-02' },
  });

  const jatuhTempoLampau = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const peminjaman = await prisma.peminjaman.create({
    data: {
      anggotaId: anggotaMahasiswa.id,
      pustakawanId: pustakawan.id,
      tanggalPinjam: new Date(Date.now() - 17 * 24 * 60 * 60 * 1000),
      itemPeminjaman: {
        create: [
          { eksemplarId: eksemplar1.id, jatuhTempo: jatuhTempoLampau },
          { eksemplarId: eksemplar3.id, jatuhTempo: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
        ],
      },
    },
    include: { itemPeminjaman: true },
  });

  const itemTerlambat = peminjaman.itemPeminjaman[0];

  await prisma.denda.create({
    data: {
      itemPeminjamanId: itemTerlambat.id,
      aturanPeminjamanId: aturanMahasiswa.id,
      jenis: 'KETERLAMBATAN',
      nominal: 3 * aturanMahasiswa.tarifDendaPerHari,
    },
  });

  await prisma.reservasi.create({
    data: { anggotaId: anggotaMahasiswa2.id, bukuId: buku1.id, status: 'MENUNGGU' },
  });

  await prisma.notifikasi.create({
    data: {
      anggotaId: anggotaMahasiswa.id,
      kanal: 'IN_APP',
      pesan: 'Peminjaman EKS-001 telah melewati jatuh tempo.',
    },
  });

  console.log('Seed selesai. Akun demo (password:', DEMO_PASSWORD, '):');
  for (const akun of akunDemo) console.log(` - ${akun.email} (${akun.role})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

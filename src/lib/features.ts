/**
 * Daftar fitur lini produk (FR-CFG-01, FR-CFG-02).
 * Inti ada di semua produk; variabel diaktifkan lewat config/<environment>.json.
 * Sumber: model variabilitas Tugas 2, berkelanjutan dari model domain Tugas 1.
 */

export const CORE_FEATURES = [
  'autentikasi',
  'anggota',
  'katalog',
  'peminjaman',
  'pengembalian',
  'denda',
] as const;

export const VARIABLE_FEATURES = [
  'perpanjangan',
  'reservasi',
  'riwayatPeminjaman',
  'notifikasiInApp',
  'notifikasiEmail',
  'laporan',
] as const;

export const ALL_FEATURES = [...CORE_FEATURES, ...VARIABLE_FEATURES] as const;

export type FeatureKey = (typeof ALL_FEATURES)[number];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  autentikasi: 'Autentikasi',
  anggota: 'Manajemen Anggota',
  katalog: 'Katalog Buku & Eksemplar',
  peminjaman: 'Peminjaman',
  pengembalian: 'Pengembalian',
  denda: 'Pengelolaan Denda',
  perpanjangan: 'Perpanjangan Peminjaman',
  reservasi: 'Reservasi Buku',
  riwayatPeminjaman: 'Riwayat Peminjaman',
  notifikasiInApp: 'Notifikasi In-App',
  notifikasiEmail: 'Notifikasi Email',
  laporan: 'Laporan Sirkulasi',
};

export interface CrossTreeConstraint {
  id: 'C1' | 'C2';
  rule: string;
  formula: string;
  reason: string;
  check: (f: Record<FeatureKey, boolean>) => boolean;
}

/**
 * Batasan lintas-pohon model fitur.
 * C1: Reservasi membutuhkan NotifikasiInApp atau NotifikasiEmail.
 * C2: Laporan membutuhkan RiwayatPeminjaman.
 */
export const CROSS_TREE_CONSTRAINTS: CrossTreeConstraint[] = [
  {
    id: 'C1',
    rule: 'Reservasi membutuhkan NotifikasiInApp atau NotifikasiEmail',
    formula: 'reservasi → (notifikasiInApp ∨ notifikasiEmail)',
    reason:
      'Anggota harus diberi tahu saat buku yang direservasi tersedia; tanpa kanal notifikasi reservasi tidak berguna.',
    check: (f) => !f.reservasi || f.notifikasiInApp || f.notifikasiEmail,
  },
  {
    id: 'C2',
    rule: 'Laporan membutuhkan RiwayatPeminjaman',
    formula: 'laporan → riwayatPeminjaman',
    reason:
      'Laporan sirkulasi disusun dari data riwayat peminjaman yang tersimpan.',
    check: (f) => !f.laporan || f.riwayatPeminjaman,
  },
];

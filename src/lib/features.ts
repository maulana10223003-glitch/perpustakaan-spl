/**
 * Daftar fitur lini produk KampusLib (FR-CFG-01, FR-CFG-02).
 * 13 kunci sesuai kontrak bersama docs/planning/README.md §2.1:
 * 6 Inti + 7 Variabel (termasuk induk grup OR `notifikasi`).
 */

export const CORE_FEATURES = [
  'autentikasi',
  'manajemenAnggota',
  'katalogBukuEksemplar',
  'peminjaman',
  'pengembalian',
  'pengelolaanDenda',
] as const;

export const VARIABLE_FEATURES = [
  'perpanjangan',
  'reservasi',
  'riwayatPeminjaman',
  'notifikasi',
  'notifikasiInApp',
  'notifikasiEmail',
  'laporan',
] as const;

export const ALL_FEATURES = [...CORE_FEATURES, ...VARIABLE_FEATURES] as const;

export type FeatureKey = (typeof ALL_FEATURES)[number];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  autentikasi: 'Autentikasi',
  manajemenAnggota: 'Manajemen Anggota',
  katalogBukuEksemplar: 'Katalog Buku & Eksemplar',
  peminjaman: 'Peminjaman',
  pengembalian: 'Pengembalian',
  pengelolaanDenda: 'Pengelolaan Denda',
  perpanjangan: 'Perpanjangan',
  reservasi: 'Reservasi',
  riwayatPeminjaman: 'Riwayat Peminjaman',
  notifikasi: 'Notifikasi',
  notifikasiInApp: 'NotifikasiInApp',
  notifikasiEmail: 'NotifikasiEmail',
  laporan: 'Laporan',
};

/** Grup OR pada model fitur: notifikasi ⇔ (notifikasiInApp ∨ notifikasiEmail). */
export const FEATURE_GROUPS = [
  {
    id: 'OR-NOTIFIKASI',
    type: 'OR' as const,
    parent: 'notifikasi' as FeatureKey,
    children: ['notifikasiInApp', 'notifikasiEmail'] as FeatureKey[],
  },
];

export interface CrossTreeConstraint {
  id: 'C1' | 'C2';
  rule: string;
  formula: string;
  reason: string;
  check: (f: Record<FeatureKey, boolean>) => boolean;
}

/**
 * Batasan lintas-pohon model fitur.
 * C1: Reservasi membutuhkan Notifikasi (NotifikasiInApp atau NotifikasiEmail).
 * C2: Laporan membutuhkan RiwayatPeminjaman.
 */
export const CROSS_TREE_CONSTRAINTS: CrossTreeConstraint[] = [
  {
    id: 'C1',
    rule: 'Reservasi membutuhkan Notifikasi (NotifikasiInApp atau NotifikasiEmail)',
    formula: 'reservasi → (notifikasiInApp ∨ notifikasiEmail)',
    reason:
      'Anggota harus diberi tahu saat buku yang direservasi tersedia; tanpa kanal notifikasi reservasi tidak berguna.',
    check: (f) => !f.reservasi || (f.notifikasi && (f.notifikasiInApp || f.notifikasiEmail)),
  },
  {
    id: 'C2',
    rule: 'Laporan membutuhkan RiwayatPeminjaman',
    formula: 'laporan → riwayatPeminjaman',
    reason: 'Laporan sirkulasi disusun dari data riwayat peminjaman yang tersimpan.',
    check: (f) => !f.laporan || f.riwayatPeminjaman,
  },
];

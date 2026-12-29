# KampusLib — SPL Peminjaman Buku Perpustakaan Universitas

Satu basis kode Next.js (App Router, TypeScript, Tailwind, Prisma, PostgreSQL) untuk menghasilkan **beberapa produk** lewat file konfigurasi, bukan salinan proyek. Lanjutan model domain Tugas 1 (sirkulasi buku cetak: mahasiswa, dosen, pustakawan) menjadi software product line.

> Tugas 2 RPLSD. Rujukan teks kebutuhan: `docs/SRS.md` / `docs/SRS.pdf` (§5 single source of truth). Kontrak teknis & pembagian kerja: `docs/planning/`.

## 1. Identitas Kelompok

| NIM | Nama | Peran Utama |
| --- | --- | --- |
| 10223003 | **Maulana Aditya** | Orang A — Tech Lead Backend, API, Database & DevOps |
| 10223058 | **Dela Deliansyah** | Orang B — Frontend, Product & SRS/Dokumen Utama |
| 10223072 | **Al Fikri Syam Abdul Hanif** | QA & Testing Lead, Dokumentasi API (`docs/api/`) |
| 10223039 | **Reyhan Ekky Kusuma Rizki** | Data Seeder & Deployment Support, Dokumentasi Arsitektur (`docs/arsitektur/`) |

## 2. Konfigurasi Produk (`PRODUCT_CONFIG`)

Satu basis kode, tiga konfigurasi valid di `config/`:

| Environment | Produk | Fitur Variabel Aktif |
| --- | --- | --- |
| `kampus-lite` | Kampus Lite | _(none — 6 fitur Inti saja)_ |
| `kampus-standar` | Kampus Standar | Perpanjangan, Reservasi, RiwayatPeminjaman, Notifikasi, NotifikasiInApp |
| `kampus-pro` | Kampus Pro | Perpanjangan, Reservasi, RiwayatPeminjaman, Notifikasi, NotifikasiInApp, Laporan |

Kunci objek `features` — **13 boolean camelCase** (kontrak bersama `docs/planning/` §2.1):

| Fitur pada model | Kunci JSON | Status |
| --- | --- | --- |
| Autentikasi | `autentikasi` | Inti |
| ManajemenAnggota | `manajemenAnggota` | Inti |
| KatalogBukuEksemplar | `katalogBukuEksemplar` | Inti |
| Peminjaman | `peminjaman` | Inti |
| Pengembalian | `pengembalian` | Inti |
| PengelolaanDenda | `pengelolaanDenda` | Inti |
| Perpanjangan | `perpanjangan` | Opsional |
| Reservasi | `reservasi` | Opsional |
| RiwayatPeminjaman | `riwayatPeminjaman` | Opsional |
| Notifikasi (induk grup OR) | `notifikasi` | Opsional |
| NotifikasiInApp | `notifikasiInApp` | OR anak `notifikasi` |
| NotifikasiEmail | `notifikasiEmail` | OR anak `notifikasi` — **Belum dikerjakan** |
| Laporan | `laporan` | Opsional |

Matriks nilai konfigurasi (P1 & P3 di-deploy; P2 contoh di SRS):

| Fitur | P1 `kampus-lite` | P2 `kampus-standar` | P3 `kampus-pro` |
| --- | :---: | :---: | :---: |
| 6 fitur Inti | Ya | Ya | Ya |
| `perpanjangan` | – | Ya | Ya |
| `reservasi` | – | Ya | Ya |
| `riwayatPeminjaman` | – | Ya | Ya |
| `notifikasi` | – | Ya | Ya |
| `notifikasiInApp` | – | Ya | Ya |
| `notifikasiEmail` | – | – | – |
| `laporan` | – | – | Ya |

Perbedaan P1 vs P3 = **5 fitur variabel berjalan**: Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, Laporan.

### Validasi & fail-fast (`FR-CFG-01`)
`src/lib/config.ts` + `src/instrumentation.ts` menolak startup jika:
1. Salah satu fitur Inti `false`/tidak ada.
2. **C1**: `reservasi → (notifikasiInApp ∨ notifikasiEmail)` (draf: `reservasi → notifikasi`).
3. **C2**: `laporan → riwayatPeminjaman`.
4. Konsistensi grup OR: `notifikasi ⇔ (notifikasiInApp ∨ notifikasiEmail)`.

Pesan pelanggaran ditampilkan jelas saat `npm start` / `npm run dev` / `npm run validate:config`.

### Guard fitur (`FR-CFG-02`)
- `GET /api/config` (publik, dibaca saat request): mengembalikan `product` (slug), `productName`, `environment`, `features` (13 boolean), `coreFeatures`, `variableFeatures`, `activeFeatures`, `featureGroups` (grup OR), `constraints` (C1, C2).
- Format error API (4xx): `{ "error": "FEATURE_DISABLED", "message": "..." }` dengan HTTP `404` saat endpoint fitur nonaktif dipanggil; `500 INVALID_PRODUCT_CONFIG` untuk config rusak.
- `withFeature(feature, handler)` / `requireFeature()` dipakai seluruh route API; UI menyembunyikan menu berdasarkan `features`.

### Mengubah produk tanpa duplikasi kode
```bash
PRODUCT_CONFIG=kampus-standar npm run dev
# saat deploy: set environment variable PRODUCT_CONFIG di project Vercel
```

## 3. Menjalankan Secara Lokal

```bash
npm install
npm approve-scripts --all      # izinkan postinstall Prisma/esbuild
docker compose up -d           # PostgreSQL lokal (atau Neon/Supabase)
cp .env.example .env
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Buka http://localhost:3000.

### Akun Demo (password: `Demo123!`)

| Email | Peran | Data Anggota |
| --- | --- | --- |
| `pustakawan@demo.local` | Pustakawan | Siti Pustakawan (NIP 198801012020011001) |
| `mahasiswa@demo.local` | Mahasiswa | Budi Mahasiswa (NIM fiktif 10224001) |
| `dosen@demo.local` | Dosen | Dr. Andi Dosen (NIDN fiktif 0012345678) |

## 4. Cakupan FR

- **Inti (16 FR, semuanya Must)**: `FR-CFG-01/02`, `FR-AUTH-01/02/03`, `FR-AGT-01/02/03`, `FR-KTG-01/02/03`, `FR-PJM-01/02`, `FR-KMB-01`, `FR-DND-01/02`.
- **Variabel (9 FR)**: `FR-PRP-01/02`, `FR-RSV-01/02`, `FR-RWT-01/02`, `FR-NTF-01` (NotifikasiInApp), `FR-LPR-01` — **dikerjakan**; `FR-NTF-02` (NotifikasiEmail, Could) — **Belum dikerjakan** (ditandai jelas di SRS & README).

Fondasi yang sudah berjalan: `FR-CFG-01`, `FR-CFG-02` (backend), autentikasi kredensial + skema Prisma & seed. Endpoint bisnis & UI menyusul mengikuti kontrak `docs/SRS.md` §7.2.

## 5. Model Domain & Kepemilikan Kode

`prisma/schema.prisma` memuat **15 entitas domain Tugas 1** (termasuk generalisasi `Anggota ← Mahasiswa / Dosen` lewat tabel subkelas) **+ `Notifikasi` = 16 kelas** sesuai diagram UML SRS, serta tabel teknis `User` untuk autentikasi web (di luar diagram domain). Peran hanya `PUSTAKAWAN`, `MAHASISWA`, `DOSEN`. Batasan domain tetap: sirkulasi buku cetak; denda hanya status/nominal tanpa proses keuangan.

Pemilik area (sesuai `docs/planning/` §5): Orang A — `prisma/schema.prisma`, `src/app/api/`, `src/lib/config.ts`, `src/lib/auth*`, deploy; Orang B — halaman non-API, `src/components/`, `docs/SRS.*`, `README.md`; Anggota 3 — `tests/`, `src/**/*.test.ts`, `docs/api/`; Anggota 4 — `prisma/seed.ts`, `docs/arsitektur/`. Perubahan file kontrak bersama hanya lewat kesepakatan & PR.

## 6. Verifikasi

```bash
npm run validate:config   # validasi semua config/<nama>.json (FR-CFG-01)
npm test                  # Vitest: FR-CFG-01 & FR-CFG-02
npx tsc --noEmit
npm run build
```

## 7. Deploy

Satu repositori → dua project Vercel dengan `PRODUCT_CONFIG=kampus-lite` dan `PRODUCT_CONFIG=kampus-pro`, berbagi `DATABASE_URL`. Link publik + akun demo akan dicantumkan di sini dan GitHub About (1 di Website, 1 di Description) setelah live.

# LibLine — Lini Produk Sirkulasi Perpustakaan Perguruan Tinggi

Satu basis kode Next.js (App Router, TypeScript, Tailwind, Prisma, PostgreSQL) untuk menghasilkan **beberapa produk** lewat file konfigurasi, bukan salinan proyek. Dikembangkan dari model domain Tugas 1 (sirkulasi buku cetak: mahasiswa, dosen, pustakawan).

> Tugas 2 RPLSD — Fondasi Backend/Infra (Orang A). SRS & UI oleh Orang B.

## Identitas Kelompok

| Peran | Nama | NIM | Tanggung Jawab |
| --- | --- | --- | --- |
| Orang A | _menunggu konfirmasi_ | _menunggu konfirmasi_ | Backend, Infra, Deploy, Config & Constraint |
| Orang B | _menunggu konfirmasi_ | _menunggu konfirmasi_ | SRS, Frontend, Dokumentasi |

> Nama & NIM akan diisi setelah dikonfirmasi kedua anggota (wajib untuk `docs/SRS.pdf` dan README).

## Konfigurasi Produk (`PRODUCT_CONFIG`)

Satu basis kode, tiga konfigurasi valid di `config/`:

| Environment | Produk | Fitur Variabel Aktif |
| --- | --- | --- |
| `kampus-lite` | Kampus Lite | _(none)_ |
| `kampus-standar` | Kampus Standar | Perpanjangan, RiwayatPeminjaman, NotifikasiInApp |
| `kampus-pro` | Kampus Pro | Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, NotifikasiEmail, Laporan |

Fitur Inti (`autentikasi`, `anggota`, `katalog`, `peminjaman`, `pengembalian`, `denda`) selalu aktif di semua produk.

Batasan lintas-pohon yang divalidasi saat start server (**FR-CFG-01**):

- **C1**: `reservasi → (notifikasiInApp ∨ notifikasiEmail)`
- **C2**: `laporan → riwayatPeminjaman`

Jika konfigurasi tidak ada, malformed, melanggar fitur Inti, atau melanggar C1/C2, server **gagal start** dengan pesan pelanggaran yang jelas (`src/instrumentation.ts`).

Backend guard (**FR-CFG-02**): `withFeature(feature, handler)` / `requireFeature()` mengembalikan `404 FEATURE_DISABLED` saat endpoint untuk fitur nonaktif dipanggil. UI membaca daftar fitur aktif dari `GET /api/config`.

### Mengubah perilaku produk tanpa duplikasi kode

```bash
PRODUCT_CONFIG=kampus-standar npm run dev
# atau saat deploy: atur environment variable PRODUCT_CONFIG=kampus-pro
```

Perubahan `PRODUCT_CONFIG` langsung mengubah fitur yang tampil di `/` dan endpoint yang diizinkan.

## Menjalankan Secara Lokal

```bash
npm install
npm approve-scripts --all      # diperlukan agar postinstall Prisma/esbuild berjalan
docker compose up -d           # PostgreSQL lokal (atau pakai Neon/Supabase)
cp .env.example .env           # atur DATABASE_URL, PRODUCT_CONFIG, NEXTAUTH_SECRET
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Buka http://localhost:3000.

### Akun Demo (password: `Demo123!`)

| Email | Peran | Terkait |
| --- | --- | --- |
| `pustakawan@demo.local` | Pustakawan | Siti Pustakawan (NIP 198801012020011001) |
| `mahasiswa@demo.local` | Mahasiswa | Budi Mahasiswa (NIM 10223003) |
| `dosen@demo.local` | Dosen | Dr. Andi Dosen (NIDN 0012345678) |

## Verifikasi

```bash
npm run validate:config   # validasi semua config/<nama>.json
npm test                  # Vitest: FR-CFG-01 & FR-CFG-02
npx tsc --noEmit
npm run build
```

## Keterlacakan Fondasi (FR-CFG)

| ID | Implementasi | Verifikasi |
| --- | --- | --- |
| `FR-CFG-01` | `config/*.json`, `src/lib/features.ts`, `src/lib/config.ts`, `src/instrumentation.ts`, `scripts/validate-config.ts` | `npm run validate:config`, `src/lib/config.test.ts` |
| `FR-CFG-02` | `GET /api/config`, `requireFeature`, `withFeature`, `FEATURE_DISABLED` (404) | `src/lib/config.test.ts`, `src/app/page.tsx` |

## Status Implementasi Fitur

- **Fondasi & Inti (Orang A)**: konfigurasi produk, validasi batasan, guard backend, autentikasi kredensial, skema Prisma & seed — selesai.
- **FR Inti bisnis & fitur variabel (endpoint + UI)**: akan ditambahkan bergantung kontrak API bersama Orang A & Orang B.
- **NotifikasiEmail & Laporan**: tersedia di `kampus-pro` pada level konfigurasi; implementasi pengiriman email & penyusunan laporan menyusul (ditandai jelas di SRS/README saat rilis).

## Catatan Model Domain

15 entitas domain Tugas 1 dipetakan ke `prisma/schema.prisma`, dengan generalisasi `Anggota ← Mahasiswa / Dosen` direpresentasikan sebagai satu tabel `Anggota` + `KategoriAnggota` + `identitas` (NIM/NIDN). Kelas teknis `User` (login) dan `Notifikasi` (fitur variabel) ditambahkan untuk kebutuhan Tugas 2. Batasan domain tetap mengikuti Tugas 1: hanya sirkulasi buku cetak; denda hanya status/nominal, tanpa proses keuangan.

## Deploy

Satu repositori → dua project Vercel (atau platform serupa) dengan variabel `PRODUCT_CONFIG` berbeda dan `DATABASE_URL` bersama. Tautan publik produk akan dicantumkan di sini, GitHub About, dan `docs/` setelah deploy.

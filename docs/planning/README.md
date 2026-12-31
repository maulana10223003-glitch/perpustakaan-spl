# Rencana & Pembagian Tugas Pengembangan — KampusLib SPL

Dokumen ini melengkapi `docs/SRS.md` / `docs/SRS.pdf`. Untuk deskripsi kebutuhan yang lengkap dan kriteria penerimaan, rujukan utama adalah `docs/SRS.md` bagian 5 (single source of truth untuk teks kebutuhan). Dokumen ini berisi kontrak teknis yang dipakai bersama, pembagian tugas per anggota, jadwal iterasi, dan progres.

## 1. Identitas Tim

- Nama lini produk: **KampusLib** (SPL Peminjaman Buku Perpustakaan Universitas)
- Domain: Sirkulasi peminjaman buku cetak perpustakaan perguruan tinggi (lanjutan Tugas 1)
- Anggota tim resmi (sama dengan Tugas 1):
  - **Maulana Aditya (10223003)** — Orang A: Tech Lead Backend, API, Database & DevOps
  - **Dela Deliansyah (10223058)** — Orang B: Frontend, Product & SRS/Dokumen Utama
  - **Al Fikri Syam Abdul Hanif (10223072)** — QA & Testing Lead, Dokumentasi API (`docs/api/`)
  - **Reyhan Ekky Kusuma Rizki (10223039)** — Data Seeder & Deployment Support, Dokumentasi Arsitektur (`docs/arsitektur/`)

> Catatan koordinasi: eksekusi inti dibagi dua jalur utama, yaitu Orang A (Maulana — backend/deploy) dan Orang B (Dela — frontend/SRS). Agar ketentuan soal *"riwayat commit yang menunjukkan kontribusi setiap anggota kelompok"* terpenuhi, Al Fikri dan Reyhan memegang paket kerja nyata masing-masing (pengujian + dokumentasi API, serta data seed + dokumentasi arsitektur) yang di-commit memakai akun GitHub mereka sendiri.

## 2. Kontrak Bersama (wajib disepakati sebelum coding paralel)

File bersama (perubahan hanya boleh lewat kesepakatan kedua pihak):
- `config/*.json`
- `prisma/schema.prisma`
- Daftar ID kebutuhan di `docs/SRS.md` bagian 5 dan kontrak endpoint di bagian 7.2

### 2.1 Skema config produk

- Lokasi file: `config/kampus-lite.json`, `config/kampus-standar.json`, `config/kampus-pro.json`
- Cara memilih produk: variabel lingkungan `PRODUCT_CONFIG` bernilai `kampus-lite`, `kampus-standar`, atau `kampus-pro`.
- Kunci objek `features` (13 kunci — nama persis camelCase ini dipakai di kode):

| Fitur pada model | Kunci JSON di `features` | Status pada model |
|---|---|---|
| Autentikasi | `autentikasi` | Wajib (Inti) |
| ManajemenAnggota | `manajemenAnggota` | Wajib (Inti) |
| KatalogBukuEksemplar | `katalogBukuEksemplar` | Wajib (Inti) |
| Peminjaman | `peminjaman` | Wajib (Inti) |
| Pengembalian | `pengembalian` | Wajib (Inti) |
| PengelolaanDenda | `pengelolaanDenda` | Wajib (Inti) |
| Perpanjangan | `perpanjangan` | Opsional |
| Reservasi | `reservasi` | Opsional |
| RiwayatPeminjaman | `riwayatPeminjaman` | Opsional |
| Notifikasi | `notifikasi` | Opsional (induk grup OR) |
| NotifikasiInApp | `notifikasiInApp` | OR anak `notifikasi` |
| NotifikasiEmail | `notifikasiEmail` | OR anak `notifikasi` (Belum dikerjakan) |
| Laporan | `laporan` | Opsional |

### 2.2 Aturan validasi config (FR-CFG-01)

Validator pada `src/lib/config.ts` wajib menolak startup jika:
1. Salah satu dari 6 fitur Inti bernilai `false` atau tidak ada.
2. **C1**: `reservasi === true` dan `notifikasi === false`.
3. **C2**: `laporan === true` dan `riwayatPeminjaman === false`.
4. Konsistensi grup OR `notifikasi`: `notifikasi` harus bernilai `true` jika dan hanya jika `notifikasiInApp` atau `notifikasiEmail` bernilai `true` (dan sebaliknya).

### 2.3 Ringkasan nilai ketiga konfigurasi

| Fitur | P1 Kampus-Lite (deploy) | P2 Kampus-Standar (contoh SRS) | P3 Kampus-Pro (deploy) |
|---|:---:|:---:|:---:|
| 6 fitur Inti | Ya | Ya | Ya |
| `perpanjangan` | – | Ya | Ya |
| `reservasi` | – | Ya | Ya |
| `riwayatPeminjaman` | – | Ya | Ya |
| `notifikasi` | – | Ya | Ya |
| `notifikasiInApp` | – | Ya | Ya |
| `notifikasiEmail` | – | – | – |
| `laporan` | – | – | Ya |

Perbedaan fitur pada 2 produk yang di-deploy (P1 vs P3) = **5 fitur variabel berjalan**: Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, dan Laporan.

### 2.4 Kontrak API antar Frontend & Backend

- `GET /api/config` (publik untuk bootstrap UI): mengembalikan `product`, `productName`, dan objek `features` (13 boolean di atas).
- Format error API: HTTP 4xx dengan body `{ "error": "pesan" }`.
- Daftar endpoint lengkap dan pemiliknya mengikuti tabel `7.2 REST API` di `docs/SRS.md`.

## 3. Daftar ID Kebutuhan & Status Cakupan

Gunakan ID berikut pada nama branch/commit, issue GitHub, dan nama/deskripsi test.

### Kebutuhan Inti (25 total FR di SRS; 16 FR Inti — semuanya Must, wajib diimplementasikan)
- Konfigurasi: `FR-CFG-01`, `FR-CFG-02`
- Autentikasi: `FR-AUTH-01`, `FR-AUTH-02`, `FR-AUTH-03`
- Manajemen Anggota: `FR-AGT-01`, `FR-AGT-02`, `FR-AGT-03`
- Katalog Buku & Eksemplar: `FR-KTG-01`, `FR-KTG-02`, `FR-KTG-03`
- Peminjaman: `FR-PJM-01`, `FR-PJM-02`
- Pengembalian: `FR-KMB-01`
- Pengelolaan Denda: `FR-DND-01`, `FR-DND-02`

### Kebutuhan Variabel (9 FR)
- Perpanjangan: `FR-PRP-01` (Must), `FR-PRP-02` (Should) — **dikerjakan**
- Reservasi: `FR-RSV-01` (Must), `FR-RSV-02` (Should) — **dikerjakan**
- Riwayat Peminjaman: `FR-RWT-01` (Must), `FR-RWT-02` (Should) — **dikerjakan**
- Notifikasi: `FR-NTF-01` (Must, `NotifikasiInApp`) — **dikerjakan**; `FR-NTF-02` (Could, `NotifikasiEmail`) — **Belum dikerjakan**
- Laporan: `FR-LPR-01` (Must, `Laporan`) — **dikerjakan**

## 4. Rencana Iterasi

Mengikuti SRS bagian 9.3 (8 iterasi, dari fondasi → inti → rilis P1 → fitur variabel → rilis P2/P3 → deploy & uji lini produk).

| Iterasi | Fokus utama | Target output |
|---|---|---|
| 1 | Persiapan repo, Next.js, Prisma schema 16 kelas, seed, validator config | Skeleton app jalan, FR-CFG-01 jalan |
| 2 | Auth, Anggota, Katalog & Eksemplar | FR-AUTH, FR-AGT, FR-KTG selesai |
| 3 | Peminjaman, Pengembalian, Denda | FR-PJM, FR-KMB, FR-DND selesai |
| 4 | FR-CFG-02 (feature guard UI & API) + deploy kandidat P1 | Kampus-Lite siap live |
| 5 | Perpanjangan & Reservasi | FR-PRP, FR-RSV selesai |
| 6 | NotifikasiInApp & Riwayat Peminjaman (uji config Standar) | FR-NTF-01, FR-RWT selesai |
| 7 | Laporan + deploy kandidat P3 | FR-LPR-01 selesai, Kampus-Pro siap live |
| 8 | Uji E2E 2 produk live, finalisasi SRS/README/docs | Siap submit link repo |

## 5. Pembagian Tugas (Pemilik Area / Code Ownership)

### Orang A — Tech Lead / Backend / DevOps
- Init Next.js App Router + TypeScript + Tailwind + Prisma, koneksi Neon/Supabase.
- `prisma/schema.prisma`, migrasi, dan `seed` (akun demo pustakawan, mahasiswa, dosen + aturan).
- Auth (NextAuth/Auth.js Credentials + bcrypt) dan otorisasi peran (`FR-AUTH-*`).
- Config loader + validator (`FR-CFG-01`) dan guard API fitur (`FR-CFG-02` sisi backend).
- API Inti: Anggota, Katalog/Eksemplar, Peminjaman, Pengembalian, Denda.
- API Variabel: Perpanjangan, Reservasi, Riwayat, NotifikasiInApp (service pencatat event), Laporan.
- Deploy 2 project Vercel + environment variable `PRODUCT_CONFIG` masing-masing.
- Menulis `docs/arsitektur/` dan `docs/api/` sesuai implementasi nyata.

### Orang B — Product Lead / Frontend / SRS-Docs (Dela Deliansyah)
- Menulis dan merapikan `docs/SRS.md` → ekspor `docs/SRS.pdf` mengikuti Template SRS.
- Menyusun dan memelihara `docs/planning/` (dokumen ini) serta matriks keterlacakan.
- Implementasi UI Next.js:
  - Layout & navigasi berdasarkan peran dan fitur dari `GET /api/config` (`FR-CFG-02` sisi UI).
  - Halaman Inti: login, dashboard, anggota, katalog/detail buku/eksemplar, peminjaman, pengembalian & denda.
  - Halaman Variabel: perpanjangan, reservasi, riwayat, notifikasi in-app, laporan.
- `docs/penggunaan-ai/` (lengkap dengan teks prompt utama asli) dan `README.md`.
- Uji manual E2E untuk P1 (Lite) dan P3 (Pro) serta mengisi bukti verifikasi (commit/test/issue).

### Anggota 3 — QA & Dokumentasi API (Al Fikri Syam Abdul Hanif)
- Menulis unit test aturan bisnis dan validator config (`NFR-06`, coverage minimal 80%) dengan ID FR pada nama/deskripsi test.
- Menulis skrip uji integrasi API (termasuk uji penolakan fitur nonaktif `FR-CFG-02` dan otorisasi peran `FR-AUTH-03`).
- Menyusun dan memverifikasi `docs/api/` sesuai endpoint yang benar-benar berjalan (request/response nyata).
- Mencatat hasil uji kegunaan (`NFR-02`) dan uji beban ringan (`NFR-01`).

### Anggota 4 — Data Seeder, Deployment Support & Dokumentasi Arsitektur (Reyhan Ekky Kusuma Rizki)
- Menyusun data seed realistis (buku, pengarang, eksemplar, anggota mahasiswa/dosen, aturan peminjaman, akun demo) dan memverifikasi konsistensinya.
- Menyusun diagram komponen dan deployment (`docs/arsitektur/`) sesuai arsitektur Next.js + Prisma + PostgreSQL + 2 project Vercel.
- Membantu verifikasi environment variables Vercel (`PRODUCT_CONFIG`, `DATABASE_URL`, `AUTH_SECRET`) dan pengecekan akses publik kedua URL (tanpa VPN).
- Menyusun draft awal dokumentasi proses AI bersama Orang B.

### Aturan kerja agar tidak konflik
1. Orang A memiliki `prisma/schema.prisma`, `src/app/api/`, `src/lib/config.ts`, `src/lib/auth*`, konfigurasi deploy. Orang B memiliki route halaman non-API (`src/app/` di luar `api/`), `src/components/`, `src/app/globals.css`, `docs/SRS.md`, `README.md`. Anggota 3 memiliki `tests/`, `src/**/*.test.ts` dan `docs/api/`. Anggota 4 memiliki `prisma/seed.ts` dan `docs/arsitektur/`.
2. Branch per fitur: `feat/FR-AREA-NN-deskripsi` atau `docs/...`. Commit menyertakan ID FR, contoh: `feat(FR-PJM-01): tambah pencatatan peminjaman`.
3. `main` selalu dalam keadaan bisa build dan jalan. Merge lewat Pull Request yang dicek sekilas oleh pasangan.
4. File kontrak bersama (config, schema Prisma, kontrak API) tidak diubah sepihak; jika perlu ubah, kabari di chat dan update dokumen terkait dalam PR yang sama.

## 6. Progres yang Dicatat

- [x] Analisis spesifikasi Tugas 2, Template SRS, dan contoh SRS (WarungKu) selesai.
- [x] Tech stack disepakati: Next.js + TypeScript + Tailwind + Prisma + PostgreSQL, hosting Vercel (2 project).
- [x] Model variabilitas dirancang (13 fitur, 1 grup OR, 2 constraint lintas-pohon, 3 konfigurasi valid).
- [x] Tiga file config contoh dibuat dan lulus validasi constraint (`scripts/verify_srs.py`).
- [x] Draf SRS lengkap (`docs/SRS.md`) mengikuti struktur Template SRS disusun dan lolos pengecekan konsistensi.
- [x] Diagram model domain (UML 16 kelas) dan diagram model fitur (vektor) dibuat dan dimasukkan ke SRS.
- [x] Template dokumentasi penggunaan AI (`docs/penggunaan-ai/README.md`) dibuat.
- [ ] Orang A: init aplikasi Next.js, skema Prisma, implementasi API, dan deploy 2 produk.
- [ ] Orang B: implementasi halaman frontend, pengisian bagian README, dan uji E2E pada URL live.

## 7. Definisi Selesai (Definition of Done) per Fitur

Sebuah kebutuhan dianggap selesai apabila:
1. Dijelaskan pada SRS dengan ID kebutuhan dan fitur pemiliknya.
2. Berjalan pada basis kode dan memenuhi skenario penerimaan terkait.
3. Untuk fitur variabel: tersembunyi di UI dan ditolak di API saat config fiturnya `false`.
4. Terlacak melalui pesan commit, issue, atau nama test yang memuat ID FR-nya.
5. Tercantum akurat pada matriks keterlacakan bagian 8 SRS (atau ditandai jelas bila belum dikerjakan).

# Dokumentasi API — KampusLib

Folder ini akan berisi dokumentasi API REST hasil implementasi (`docs/api/`) sesuai kontrak pada **SRS Bagian 7 (Antarmuka eksternal)**.

## Status

**Belum dikerjakan** — implementasi endpoint Next.js Route Handlers (`src/app/api/`) belum dimulai. Dokumen ini disiapkan sebagai penanda struktur repositori dan rencana isi agar tidak ada klaim API yang belum berjalan.

## Rencana Isi (diisi oleh Al Fikri Syam Abdul Hanif bersama Maulana Aditya setelah API berjalan)

1. Daftar endpoint aktif per konfigurasi produk (P1 Kampus-Lite dan P3 Kampus-Pro), termasuk perilaku HTTP `404`/`403` saat fitur nonaktif dipanggil (`FR-CFG-02`).
2. Contoh request/response nyata hasil eksekusi (bukan hanya contoh desain SRS), lengkap dengan kode status `200/201`, `400`, `401`, `403`, `404`, `409`.
3. Penjelasan autentikasi sesi cookie Auth.js (`/api/auth/*`), peran `Pustakawan` dan `Anggota` (`FR-AUTH-03`), serta cara memperoleh cookie sesi saat pengujian.
4. Hasil pengujian integrasi API oleh QA (ID test mencantumkan ID FR terkait, mis. `FR-PJM-01`, `FR-KMB-01`).

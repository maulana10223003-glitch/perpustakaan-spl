# Dokumentasi Arsitektur — KampusLib

Folder ini akan berisi dokumen arsitektur perangkat lunak lini produk (`docs/arsitektur/`) yang menjelaskan bagaimana satu basis kode Next.js diwujudkan menjadi beberapa produk berbeda melalui konfigurasi.

## Status

**Belum dikerjakan** — kode aplikasi Next.js dan deployment Vercel belum dibuat. Diagram dan keputusan arsitektur final akan disusun mengikuti struktur kode yang benar-benar berjalan (tidak mengarang komponen yang tidak ada).

## Rencana Isi (dikoordinasikan oleh Reyhan Ekky Kusuma Rizki bersama Orang A & Orang B)

1. **Diagram komponen / modul** (SVG/PNG): pembagian modul Inti vs modul variabel (`Perpanjangan`, `Reservasi`, `RiwayatPeminjaman`, `Notifikasi`, `Laporan`), penjaga fitur `assertFeatureEnabled` di backend dan filter menu di frontend (`FR-CFG-01`, `FR-CFG-02`).
2. **Diagram aliran konfigurasi**: pemuatan `PRODUCT_CONFIG` → pembacaan `config/*.json` → validasi 4 aturan (`Inti wajib true`, konsistensi grup OR, `C1`, `C2`) → ekspos `GET /api/config` → penyesuaian UI & proteksi API.
3. **Diagram deployment**: 1 repositori GitHub → 2 project Vercel dengan nilai `PRODUCT_CONFIG` berbeda (`kampus-lite` dan `kampus-pro`), database PostgreSQL (Neon/Supabase), serta pengguna yang mengakses URL publik.
4. **Alasan keputusan arsitektur** (ringkas, selaras dengan SRS 9.1–9.2) dan cara menjalankan ulang arsitektur ini di lokal.

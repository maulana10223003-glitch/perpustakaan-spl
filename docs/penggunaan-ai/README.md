# Dokumentasi Penggunaan AI

> Status dokumen: **Belum final — sedang dikumpulkan selama proyek berjalan**. Bagian prompt implementasi kode, hasil verifikasi tim setelah coding, dan refleksi akhir baru boleh diisi dengan data nyata setelah tahap implementasi dan pengujian dilakukan. Jangan mengarang prompt atau hasil verifikasi yang tidak pernah terjadi.

## 1. Informasi Umum

- Proyek: KampusLib (SPL Peminjaman Buku Perpustakaan Universitas)
- Tugas: Tugas 2 RPLSD
- Periode penggunaan AI: mulai 29 Desember 2026 (tahap analisis spesifikasi, model domain/fitur, dan SRS) hingga pengumpulan proyek (batas 8 Januari 2027). Perbarui tanggal akhir sesuai penggunaan terakhir.

## 2. Model AI yang Digunakan

| Model | ID / Versi | Kegunaan yang Sudah Dilakukan |
|---|---|---|
| Big Pickle (model OpenCode) | `opencode/big-pickle` | Analisis PDF Tugas 1, Tugas 2, Template SRS & contoh; penyusunan dan pemolesan SRS (`docs/SRS.md` & `docs/SRS.pdf`); perancangan model domain 16 kelas (UML SVG), model fitur 13 fitur (SVG), konfigurasi JSON P1/P2/P3, skrip verifikasi konsistensi; kerangka planning dan README |

> Jika tim menggunakan model AI lain untuk coding/review/testing/deploy (misalnya model di OpenCode yang berbeda atau ChatGPT/Claude/Gemini), tambahkan barisnya di tabel ini sesuai model dan versi yang benar-benar dipakai.

## 3. Tools / Harness yang Digunakan

- **Harness AI**: OpenCode (agent harness dengan tool file `read`/`write`/`edit`, shell PowerShell, dan tool `question` untuk konfirmasi keputusan ke pengguna).
- **Tool pendukung yang dipakai bersama AI dalam sesi ini**:
  - Python: `pypdf` (ekstraksi & verifikasi teks PDF soal/template dan hasil `docs/SRS.pdf`), `markdown` (konversi Markdown ke HTML).
  - Playwright + Google Chrome (`chrome.exe` terinstal): render SVG ke PNG, cek bbox teks SVG (0 overlap / 0 keluar batas), dan cetak HTML ke PDF berhalaman campur (A4 portrait + landscape).
  - Skrip verifikasi internal di folder `scripts/` (`verify_srs.py`, `build_pdf.py`, `final_qa.py`, `check_svg_text.py`).
- **Tools lain untuk tahap berikutnya (isi yang benar-benar dipakai tim nanti)**: GitHub, Vercel, Neon/Supabase, VS Code, dan tools lain bila digunakan.

## 4. Prompt Utama (Wajib Teks Lengkap, Bukan Ringkasan)

> Petunjuk pengisian sebelum submit: salin-tempel **persis teks prompt asli** dari riwayat chat sesi OpenCode milik Dela (dan anggota lain bila ada sesi terpisah). Karena sebagian percakapan awal sesi ini telah dipadatkan menjadi ringkasan oleh harness, anggota tim wajib mengambil teks prompt lengkap dari tampilan riwayat sesi OpenCode atau log sesi lokal agar kutipannya utuh dan autentik.

Minimal muat:

1. Prompt awal analisis PDF Tugas 2, Template SRS, contoh SRS, dan Tugas 1 + permintaan rencana pembagian kerja dua orang (Orang A backend/deploy, Orang B frontend/SRS).
2. Prompt penyusunan dan perapihan draf SRS (`docs/SRS.md`) berdasarkan `Template SRS.pdf` dan domain Tugas 1, termasuk instruksi terakhir **"rapihin dlu bro"** beserta konteks jawaban konfirmasi 4 anggota resmi kelompok.
3. Prompt implementasi fitur per FR, perbaikan bug, QA/testing, dan deployment (ditempel setelah tahap tersebut benar-benar dilakukan).

### 4.1 Prompt Analisis Spesifikasi

```text
Belum ditempel lengkap — ambil verbatim dari riwayat chat sesi OpenCode sebelum submit.
```

### 4.2 Prompt Penyusunan dan Perapihan SRS

```text
Prompt eksplisit yang terekam pada tahap pemolesan dokumen (pesan user ke harness): "rapihin dlu bro".
Teks lengkap prompt-prompt penyusunan SRS sebelumnya (termasuk jawaban konfirmasi anggota resmi Maulana Aditya 10223003, Dela Deliansyah 10223058, Al Fikri Syam Abdul Hanif 10223072, Reyhan Ekky Kusuma Rizki 10223039) wajib disalin utuh dari riwayat sesi OpenCode sebelum submit.
```

### 4.3 Prompt Implementasi Kode, Pengujian, dan Deployment

```text
Belum dikerjakan — akan diisi dengan teks prompt lengkap setelah sesi implementasi fitur, perbaikan bug, dan deploy benar-benar berlangsung (jika menggunakan prompt per fitur, boleh disimpan sebagai file pendukung di folder docs/penggunaan-ai/ lalu dicantumkan nama filenya di sini, namun tetap sertakan prompt utama lengkapnya).
```

## 5. Bagian yang Dibantu AI vs Diverifikasi/Direvisi oleh Tim

| Bagian | Dibantu AI | Verifikasi / Revisi yang Dilakukan atau Wajib Dilakukan Tim |
|---|---|---|
| Analisis ketentuan Tugas 2 & template | AI mengekstrak PDF soal/template, merangkum syarat kelompok (kelompok sama dengan Tugas 1 = 4 orang), syarat About GitHub, model fitur, FR/NFR, dan syarat format SRS (tanpa Petunjuk, tanpa kurung siku) | Dela mengonfirmasi langsung identitas 4 anggota resmi dan pembagian Orang A = Maulana Aditya, Orang B = Dela. Anggota tim wajib membaca ulang ketentuan resmi dosen untuk memastikan tidak ada tafsir yang keliru. |
| Desain model fitur & konfigurasi | AI mengusulkan 13 fitur, grup OR Notifikasi, batasan C1/C2, dan 3 konfigurasi P1/P2/P3 yang valid | Diverifikasi otomatis silang antara `SRS.md`, matriks keterlacakan, dan ketiga file `config/*.json` melalui `scripts/verify_srs.py` (hasil: 0 error). Tim tetap perlu memastikan kesepakatan final dengan Orang A. |
| Model domain (UML 16 kelas) | AI menyusun perluasan dari 15 kelas Tugas 1 (tambah `Notifikasi`, atribut `email`/`passwordHash`, komposisi `Buku`–`Eksemplar`) dan membuat SVG manual + A* routing | Diverifikasi via skrip cek geometri (`check_svg_text.py`: 0 teks tumpang tindih, 0 keluar batas) dan struktur kelas/relasi. Tim wajib memeriksa ulang secara visual pada `docs/SRS.pdf` sebelum submit. |
| Draf & PDF SRS | AI menyusun 25 FR, NFR, skenario Gherkin, tabel API, matriks keterlacakan, dan generator PDF dua lintasan (`build_pdf.py`) | Diverifikasi teknis oleh skrip (0 `[`/`]`, 0 `Petunjuk`, 42 entri TOC cocok halaman, 2 diagram vektor lengkap, 4 nama/NIM lengkap). **Catatan jujur**: penemuan sempat adanya halaman diagram berisi ikon rusak akibat path HTML yang berpindah folder ditemukan lewat pemeriksaan struktur stream PDF — ini membuktikan output AI tidak boleh dianggap benar tanpa inspeksi mandiri. |
| Kode aplikasi Next.js, API, Prisma, UI | (Akan diisi setelah implementasi — tulis apa adanya bagian yang di-generate AI dan apa yang ditulis/diubah manual tim) | Wajib diisi setelah coding: bagaimana tim menjalankan test, mengecek fitur on/off benar-benar berfungsi pada P1 & P3, serta bug AI apa saja yang ditemukan dan diperbaiki manusia. |
| Deployment 2 URL publik & docs akhir | (Akan diisi setelah deploy) | Tim memverifikasi kedua URL bisa dibuka publik tanpa VPN, perbedaan fitur nyata, dan akun demo per peran dapat login. |

## 6. Risiko dan Keterbatasan Penggunaan AI

- AI bisa menghasilkan ID, endpoint, atau struktur folder yang tidak konsisten dengan kode aktual jika kontrak (`config/*.json` dan ID FR di SRS) tidak dijadikan acuan tunggal.
- AI bisa mengasumsikan fitur sudah selesai/di-deploy padahal belum — karena itu semua status di SRS dan README ditandai eksplisit dengan frasa **Belum dikerjakan** selama belum ada bukti kode jalan dan URL live.
- AI bisa menghasilkan tampilan diagram yang tumpang tindih atau salah path file tanpa disadari — mitigasinya adalah verifikasi geometris SVG (bbox) dan verifikasi stream vektor/teks pada PDF hasil render, ditambah inspeksi visual manusia.
- Riwayat percakapan panjang dapat dipadatkan (checkpoint summary) oleh harness, sehingga kutipan prompt lama harus diambil dari log asli, bukan mengarang ulang dari ingatan ringkasan.

## 7. Refleksi Kelompok (Diisi Setelah Proyek Selesai)

### Kelebihan
- (Diisi oleh tim setelah proyek selesai — contoh hal yang bisa dievaluasi secara jujur: kecepatan menyusun draf SRS terstruktur 30 halaman, konsistensi penomoran FR lintas tabel/config/test, dan otomasi render PDF dengan halaman diagram landscape.)

### Kekurangan
- (Diisi oleh tim setelah proyek selesai — contoh hal nyata yang sudah terlihat pada tahap SRS: model tidak dapat melihat PDF/gambar secara visual langsung sehingga sempat terlewat satu kali gagal muat gambar yang baru ketahuan lewat pengecekan stream PDF; label model fitur pada diagram perlu pemecahan baris khusus; ringkasan konteks otomatis membuat kutipan prompt lama perlu diambil manual dari riwayat.)

### Pelajaran
- (Diisi oleh tim setelah proyek selesai — pelajaran mengenai pentingnya kontrak konfigurasi JSON & ID FR sebagai sumber kebenaran tunggal antara backend, frontend, QA, dan dokumen, serta pentingnya verifikasi independen terhadap hasil kerja AI.)

# Spesifikasi Kebutuhan Perangkat Lunak (SRS)
**KampusLib — Lini Produk Perangkat Lunak Peminjaman Buku Perpustakaan Universitas**

| Identitas | Isi |
|---|---|
| Nama produk / lini produk | KampusLib |
| Domain | Perpustakaan universitas (sirkulasi peminjaman buku cetak) |
| Anggota tim (nama, NIM) | Maulana Aditya (10223003); Dela Deliansyah (10223058); Al Fikri Syam Abdul Hanif (10223072); Reyhan Ekky Kusuma Rizki (10223039) |
| Versi dokumen | 1.0 |
| Tanggal dokumen | 29 Desember 2026 |

---

## 1. Pendahuluan

KampusLib adalah lini produk perangkat lunak berbasis web untuk layanan sirkulasi peminjaman buku cetak di perpustakaan universitas. Lini produk ini ditujukan bagi pustakawan serta anggota perpustakaan (mahasiswa dan dosen) untuk mengatasi masalah pencatatan sirkulasi manual yang rawan kehilangan jejak pinjaman, ketidakjelasan jatuh tempo, perhitungan denda yang tidak konsisten, dan sulitnya mengetahui ketersediaan eksemplar maupun antrean reservasi. KampusLib dibangun dengan satu basis kode yang menghasilkan beberapa produk berbeda melalui pemilihan fitur pada file konfigurasi produk.

### 1.1 Tujuan

Dokumen ini memuat spesifikasi kebutuhan perangkat lunak KampusLib sebagai sebuah lini produk perangkat lunak (software product line). Tujuannya adalah mendokumentasikan model domain yang diperbarui, model variabilitas beserta batasannya, kebutuhan fungsional dan non-fungsional, antarmuka eksternal, matriks keterlacakan, serta rencana pengembangan. Pembaca dokumen ini adalah anggota tim pengembang (penganalisis, perancang, pemrogram, dan penguji), dosen pengampu mata kuliah Rekayasa Perangkat Lunak Spesifik Domain, serta penilai proyek.

### 1.2 Ruang lingkup

Termasuk:

- Fungsi utama (Inti) yang ada di semua produk: konfigurasi produk dan penegakan batasan fitur, autentikasi dan hak akses per peran, manajemen anggota, katalog buku dan eksemplar, pencatatan peminjaman, pencatatan pengembalian, serta pengelolaan denda.
- Fitur opsional/varian: Perpanjangan, Reservasi, RiwayatPeminjaman, Notifikasi (dengan pilihan grup OR NotifikasiInApp atau NotifikasiEmail), dan Laporan.
- Konfigurasi produk dari model variabilitas: P1 Kampus-Lite, P2 Kampus-Standar, dan P3 Kampus-Pro. P1 dan P3 direncanakan untuk di-deploy ke cloud publik.

Tidak termasuk:

- Pengadaan koleksi, katalogisasi dan klasifikasi bibliografis mendalam, inventarisasi koleksi berkala, pinjam antar perpustakaan, layanan referensi, dan bebas pustaka.
- Koleksi digital atau e-book serta koleksi yang hanya boleh dibaca di tempat.
- Peran pengunjung umum non-anggota dan pemasok sebagai pengguna aplikasi.
- Integrasi pembayaran denda dengan payment gateway atau pencatatan akuntansi keuangan; sistem hanya mencatat nominal dan status denda.
- Integrasi dengan sistem akademik universitas (SIAKAD) eksternal; data anggota diinput atau di-seed di dalam aplikasi.

### 1.3 Definisi

| Istilah | Arti |
|---|---|
| SPL | Software product line: keluarga produk yang dibangun dari aset inti bersama dan variasi yang dikelola. |
| Fitur | Karakteristik yang terlihat oleh pengguna dan dapat dimasukkan atau tidak ke dalam sebuah produk. |
| Model fitur | Pohon fitur dengan relasi wajib, opsional, OR, dan XOR, ditambah batasan lintas-pohon. |
| Konfigurasi produk | Pilihan fitur yang valid dan mendefinisikan satu produk. |
| Pustakawan | Staf perpustakaan yang melayani transaksi peminjaman, pengembalian, dan administrasi perpustakaan. |
| Anggota | Pihak terdaftar yang berhak meminjam buku, yaitu mahasiswa atau dosen. |
| Buku | Judul karya bibliografis yang diidentifikasi melalui ISBN, judul, penerbit, dan tahun terbit. |
| Eksemplar | Salinan fisik dari suatu buku yang benar-benar dipinjam dan memiliki kode serta lokasi rak tersendiri. |
| Peminjaman | Peristiwa transaksi peminjaman yang dilakukan anggota dan dilayani pustakawan. |
| ItemPeminjaman | Rincian satu eksemplar di dalam transaksi peminjaman yang memiliki jatuh tempo sendiri. |
| Jatuh tempo | Batas tanggal pengembalian sebuah item peminjaman. |
| Perpanjangan | Pemanjangan tanggal jatuh tempo sebelum batas waktu yang ditentukan aturan. |
| Reservasi | Pemesanan judul buku ketika seluruh eksemplarnya sedang tidak tersedia untuk dipinjam. |
| Denda | Sanksi atas keterlambatan, kerusakan, atau kehilangan buku yang dicatat nilainya di sistem. |
| Feature flag | Mekanisme mengaktifkan atau menonaktifkan fitur perangkat lunak melalui konfigurasi tanpa menyalin basis kode. |

### 1.4 Konvensi

- ID kebutuhan fungsional memakai pola `FR-AREA-NN` dan kebutuhan non-fungsional memakai pola `NFR-NN`.
- Setiap kebutuhan fungsional menyebut fitur pemiliknya pada kolom Fitur. Istilah Inti berarti kebutuhan tersebut ada di semua produk.
- Prioritas memakai MoSCoW: Must (wajib), Should (sebaiknya ada), Could (boleh ada).
- Tanda `Ya` pada tabel konfigurasi berarti fitur dipilih (bernilai `true` pada file JSON), sedangkan tanda `–` berarti fitur tidak dipilih (bernilai `false`).
- Kebutuhan yang berada di luar cakupan implementasi kelompok ditandai secara eksplisit dengan frasa **Belum dikerjakan**.
- ID kebutuhan digunakan kembali pada pesan commit, deskripsi issue, dan nama/deskripsi pengujian untuk memastikan keterlacakan.

---

## 2. Deskripsi umum

KampusLib berbentuk aplikasi web yang diakses melalui peramban oleh pustakawan, mahasiswa, dan dosen. Aplikasi menyediakan fungsi sirkulasi inti untuk seluruh konfigurasi dan fungsi tambahan yang hanya muncul jika fiturnya dipilih. Fitur dipilih untuk setiap produk melalui file konfigurasi JSON di folder `config/` yang ditentukan melalui variabel lingkungan `PRODUCT_CONFIG` saat aplikasi dinyalakan. Sistem memvalidasi konfigurasi terhadap batasan model fitur sebelum menerima trafik.

### 2.1 Perspektif produk

KampusLib adalah sistem baru yang menggantikan pencatatan sirkulasi manual (buku sirkulasi atau lembar kerja terpisah). Sistem berdiri sendiri (tidak terhubung wajib dengan sistem eksternal universitas) dan terdiri atas tiga komponen utama:

- **Frontend web**: antarmuka pengguna berbasis Next.js (React) yang menampilkan menu dan halaman sesuai peran pengguna serta konfigurasi fitur aktif.
- **Backend REST API**: layanan berbasis Next.js Route Handlers yang menjalankan aturan bisnis sirkulasi, autentikasi sesi, otorisasi peran, dan pemeriksaan fitur aktif.
- **Basis data**: PostgreSQL yang dikelola melalui Prisma ORM untuk menyimpan entitas domain dan data konfigurasi runtime.

### 2.2 Kelompok pengguna

| Pengguna | Peran di sistem | Ada di |
|---|---|---|
| Pustakawan | Mengelola data anggota, buku, dan eksemplar; mencatat peminjaman, pengembalian, dan denda; mengelola reservasi dan melihat laporan sesuai fitur aktif | Semua produk |
| Mahasiswa | Anggota yang dapat login, melihat katalog, melihat riwayat pinjam, serta mengajukan perpanjangan atau reservasi jika fiturnya aktif | Semua produk |
| Dosen | Anggota dengan aturan pinjam kategori dosen; dapat login, melihat katalog, melihat riwayat pinjam, serta mengajukan perpanjangan atau reservasi jika fiturnya aktif | Semua produk |

### 2.3 Lingkungan operasi

- Klien: peramban web modern (Google Chrome, Microsoft Edge, Mozilla Firefox versi dua rilis terakhir) pada sistem operasi Windows, macOS, atau Linux; tampilan responsif untuk lebar layar mulai 360 px.
- Server: layanan cloud Vercel menjalankan runtime Node.js LTS (Next.js) dalam kontainer/serverless; basis data PostgreSQL terkelola pada Neon atau Supabase yang dapat diakses melalui jaringan TLS.
- Jaringan: koneksi internet dengan protokol HTTPS; aplikasi tidak dirancang untuk bekerja tanpa koneksi jaringan (non-offline).

### 2.4 Batasan

- Bahasa antarmuka utama adalah Bahasa Indonesia.
- Basis kode harus tunggal; variasi produk hanya berasal dari file konfigurasi JSON di direktori `config/` dan variabel lingkungan `PRODUCT_CONFIG`.
- Nominal denda dinyatakan dalam satuan Rupiah (IDR) dengan tipe bilangan bulat tanpa desimal.
- Format tanggal yang disimpan di basis data mengikuti ISO 8601 dan ditampilkan pada antarmuka sebagai `DD-MM-YYYY`.
- Semua kebutuhan Inti berprioritas Must harus berjalan pada produk yang di-deploy.
- Batas waktu pengumpulan proyek adalah 8 Januari 2027 pukul 23.59 WIB.
- Konfigurasi produk harus memenuhi batasan model fitur (bagian 4.2).

### 2.5 Asumsi dan ketergantungan

- Jumlah pengguna simultan pada masa demo berada pada skala kecil hingga menengah (diperkirakan kurang dari 50 pengguna serentak) dengan volume data demo ratusan judul buku.
- Pustakawan memiliki alamat email yang valid; email anggota dapat bersifat fiktif pada akun demo selama formatnya valid.
- Ketersediaan aplikasi bergantung pada ketersediaan layanan cloud Vercel dan basis data PostgreSQL terkelola (Neon atau Supabase).
- Pengiriman email eksternal untuk fitur `NotifikasiEmail` membutuhkan layanan SMTP/API email pihak ketiga; karena fitur tersebut tidak dikerjakan, produk yang di-deploy tidak bergantung pada layanan email pihak ketiga.

---

## 3. Model domain

Model domain KampusLib terdiri atas **16 kelas**: 15 kelas dari model domain Tugas 1 ditambah satu kelas variabel baru, yaitu `Notifikasi`. Kelas yang menjadi pusat model adalah `Peminjaman` dan `ItemPeminjaman`, karena keduanya menghubungkan pelaku (`Anggota`, `Pustakawan`), objek koleksi (`Eksemplar` dan `Buku`), aturan (`AturanPeminjaman`), maupun kejadian turunan (`Pengembalian`, `Denda`, dan `Perpanjangan`). Sebanyak **3 kelas hanya ada jika fiturnya dipilih**, yaitu `Perpanjangan` (fitur Perpanjangan), `Reservasi` (fitur Reservasi), dan `Notifikasi` (fitur Notifikasi); fitur Laporan dan RiwayatPeminjaman memakai kelas Inti yang sudah ada (`Peminjaman`, `ItemPeminjaman`, `Pengembalian`, `Denda`) tanpa menambah kelas baru.

**Diagram kelas UML**

<div class="diagram-landscape">
<img src="diagram/model-domain.png" alt="Diagram kelas UML KampusLib" />
<p class="caption">Gambar 1 — Diagram kelas UML KampusLib. Kelas berwarna biru merupakan kelas Inti; kelas berwarna kuning dengan stereotip (Perpanjangan, Reservasi, Notifikasi) hanya ada jika fiturnya dipilih.</p>
</div>

Keterangan notasi pada Gambar 1 (halaman landscape sebelumnya):

- Panah segitiga kosong menunjukkan generalisasi (`Mahasiswa` dan `Dosen` merupakan generalisasi dari `Anggota`).
- Belah ketupat kosong menunjukkan agregasi (`Perpustakaan` dengan `Pustakawan` dan `Buku`).
- Belah ketupat terisi menunjukkan komposisi (`Buku` dengan `Eksemplar`, `Peminjaman` dengan `ItemPeminjaman`, dan `ItemPeminjaman` dengan `Perpanjangan`).
- Garis putus-putus berpanah terbuka menunjukkan dependensi (`Denda` mengacu pada `AturanPeminjaman` untuk perhitungan tarif).
- Multiplisitas menggunakan notasi `1` (tepat satu), `0..1` (nol atau satu), `0..*` (nol atau banyak), dan `1..*` (satu atau lebih/banyak).
- Penanda kelas terkait fitur menggunakan kombinasi stereotip dan warna: kotak kuning dengan stereotip fitur = kelas variabel; kotak biru tanpa stereotip fitur = kelas Inti.

**Catatan perubahan utama model domain dari Tugas 1**

Sesuai ketentuan Tugas 2, model domain hasil Tugas 1 diperluas dan diperbaiki tanpa mengubah domain inti perpustakaan. Perubahan utamanya adalah:

1. **Penambahan kelas `Notifikasi` (perluasan)**: kelas ke-16 ini ditambahkan untuk menampung pesan pemberitahuan kepada anggota (fitur variabel Notifikasi, terutama NotifikasiInApp). Kelas ini memiliki atribut `jenis`, `pesan`, `waktuDibuat`, dan `sudahDibaca`, dengan relasi satu arah dari `Anggota` (satu anggota dapat menerima banyak notifikasi).
2. **Penambahan atribut akun untuk kebutuhan autentikasi web (perluasan)**: pada Tugas 1 model dibatasi murni pada konsep dunia nyata tanpa aspek teknis. Untuk Tugas 2, `Pustakawan` dan `Anggota` diberi atribut `email` dan `passwordHash` agar dapat diimplementasikan sebagai akun login per peran. Kata sandi tidak pernah disimpan sebagai teks polos.
3. **Penegasan relasi `Buku`–`Eksemplar` (perbaikan)**: pada tabel kardinalitas Tugas 1 relasi ini belum dicantumkan secara eksplisit. Pada model ini ditambahkan komposisi `Buku` 1 dengan `Eksemplar` `0..*` agar jelas bahwa setiap salinan fisik terdaftar pada satu judul buku, sedangkan transaksi peminjaman tetap merujuk ke `Eksemplar`.
4. **Penegasan tipe atribut dan nilai enumerasi (perbaikan)**: Tugas 1 hanya memuat atribut tanpa tipe formal pada deskripsi teks. Pada Tugas 2 setiap atribut diberi tipe data eksplisit (`String`, `Integer`, `Date`, `Boolean`, dan tipe enumerasi) serta daftar nilai enumerasi pada bagian 3.2 agar konsisten dengan skema basis data Prisma.
5. **Kelas khusus variabel**: `Perpanjangan` (sudah ada di Tugas 1) dan `Reservasi` (sudah ada di Tugas 1) dipertahankan sebagai kelas konsep, tetapi penandaannya dipertegas sebagai kelas yang fungsionalitasnya hanya aktif bila fitur variabel terkait dipilih pada konfigurasi produk. Kelas `Perpanjangan` tetap merupakan kelas domain (bukan kelas teknis seperti Service atau Controller).

### 3.1 Kelas

| Kelas | Fitur | Deskripsi |
|---|---|---|
| Perpustakaan | Inti | Pemilik koleksi buku dan tempat pustakawan bekerja. |
| Pustakawan | Inti | Staf yang melayani transaksi peminjaman, pengembalian, dan pengelolaan denda; memiliki akun login. |
| Anggota | Inti | Kelas abstrak pengguna terdaftar yang berhak meminjam; menyimpan identitas umum dan akun login. |
| Mahasiswa | Inti | Jenis anggota dengan identitas NIM dan program studi. |
| Dosen | Inti | Jenis anggota dengan identitas NIDN dan departemen. |
| AturanPeminjaman | Inti | Menetapkan batas jumlah pinjam, lama pinjam, batas perpanjangan, dan tarif denda harian per kategori anggota. |
| Buku | Inti | Judul bibliografis (ISBN, judul, penerbit, tahun terbit) yang menjadi objek katalog dan reservasi. |
| Pengarang | Inti | Penulis buku; satu buku dapat memiliki banyak pengarang dan sebaliknya. |
| Eksemplar | Inti | Salinan fisik buku dengan kode unik, lokasi rak, kondisi, dan status ketersediaan. |
| Peminjaman | Inti | Transaksi peminjaman oleh anggota yang dilayani pustakawan pada waktu tertentu. |
| ItemPeminjaman | Inti | Rincian per eksemplar dalam satu transaksi peminjaman; menyimpan jatuh tempo, jumlah perpanjangan, dan status item. |
| Pengembalian | Inti | Peristiwa pengembalian eksemplar yang diterima pustakawan, mencatat tanggal dan kondisi saat kembali. |
| Denda | Inti | Pencatatan sanksi keterlambatan, kerusakan, atau kehilangan beserta nominal dan status pelunasan. |
| Perpanjangan | Perpanjangan | Kejadian pemanjangan jatuh tempo sebuah item peminjaman; hanya ada jika fitur Perpanjangan dipilih. |
| Reservasi | Reservasi | Permohonan pemesanan buku oleh anggota beserta status antreannya; hanya ada jika fitur Reservasi dipilih. |
| Notifikasi | Notifikasi | Pesan pemberitahuan dalam aplikasi untuk anggota; hanya ada jika fitur Notifikasi dipilih. |

### 3.2 Enumerasi

| Enumerasi | Nilai |
|---|---|
| StatusKeanggotaan | `AKTIF`, `NONAKTIF` |
| StatusEksemplar | `TERSEDIA`, `DIPINJAM`, `RUSAK`, `HILANG` |
| StatusPeminjaman | `AKTIF`, `SELESAI` |
| StatusItem | `DIPINJAM`, `DIPERPANJANG`, `DIKEMBALIKAN`, `TERLAMBAT` |
| JenisDenda | `KETERLAMBATAN`, `KERUSAKAN`, `KEHILANGAN` |
| StatusDenda | `BELUM_LUNAS`, `LUNAS` |
| StatusReservasi | `MENUNGGU`, `DIPENUHI`, `DIBATALKAN` |
| JenisNotifikasi | `PEMINJAMAN`, `PERPANJANGAN`, `RESERVASI`, `DENDA`, `JATUH_TEMPO` |

### 3.3 Aturan bisnis

- **RB-01 (Ketersediaan eksemplar)**: Hanya eksemplar berstatus `TERSEDIA` yang boleh dipinjam. Saat `ItemPeminjaman` dibuat, status `Eksemplar` berubah menjadi `DIPINJAM`.
- **RB-02 (Kuota buku anggota)**: Anggota hanya dapat meminjam jika status keanggotaannya `AKTIF` dan jumlah item aktifnya ditambah jumlah item baru tidak melebihi `maksBuku` pada `AturanPeminjaman` sesuai kategori anggotanya.
- **RB-03 (Penetapan jatuh tempo)**: Tanggal jatuh tempo awal setiap item peminjaman dihitung sebagai `tanggalPinjam` ditambah `lamaPinjamHari` dari `AturanPeminjaman` yang berlaku untuk kategori anggota.
- **RB-04 (Aturan perpanjangan)**: Perpanjangan hanya boleh dilakukan sebelum tanggal jatuh tempo, item belum dikembalikan, dan `jumlahPerpanjangan` masih lebih kecil dari `maksPerpanjangan`. Setiap perpanjangan yang berhasil membuat satu record `Perpanjangan`, menambah `jumlahPerpanjangan` sebesar satu, dan menambah `tanggalJatuhTempo` sebesar `lamaPinjamHari` hari (nilai `jatuhTempoBaru` pada `Perpanjangan` sama dengan tanggal jatuh tempo hasil perpanjangan).
- **RB-05 (Pengembalian)**: Satu item peminjaman hanya memiliki maksimal satu `Pengembalian`. Setelah pengembalian dicatat, status item menjadi `DIKEMBALIKAN`, dan status `Eksemplar` berubah menjadi `TERSEDIA` jika kondisi fisiknya baik atau `RUSAK` jika kondisinya rusak.
- **RB-06 (Perhitungan denda)**: Denda keterlambatan dihitung sebagai jumlah hari keterlambatan (selisih hari antara `tanggalKembali` dan `tanggalJatuhTempo`, dengan nilai minimal nol) dikalikan `tarifDendaPerHari` dari `AturanPeminjaman` yang berlaku. Satu item peminjaman memiliki paling banyak satu catatan `Denda` aktif (`0..1`) yang menyimpan jenis, nominal Rupiah berupa bilangan bulat non-negatif, dan status pelunasan. Untuk kasus kerusakan atau kehilangan, pustakawan memperbarui jenis dan nominal denda pada catatan tersebut sesuai ketentuan perpustakaan (`FR-DND-02`).
- **RB-07 (Aturan reservasi)**: Reservasi hanya dapat dibuat jika fitur `Reservasi` aktif dan jumlah eksemplar berstatus `TERSEDIA` untuk judul tersebut bernilai nol. Anggota tidak boleh memiliki dua reservasi berstatus `MENUNGGU` untuk judul yang sama.
- **RB-08 (Pembuatan notifikasi)**: Ketika fitur `Notifikasi` dan `NotifikasiInApp` aktif, peristiwa penting (peminjaman baru, perpanjangan, reservasi diajukan, denda tercatat) menghasilkan satu baris `Notifikasi` untuk anggota terkait dengan `sudahDibaca` bernilai `false`.

---

## 4. Model variabilitas

Model fitur KampusLib memuat **13 fitur** (di luar akar `KampusLib`): **6 fitur tingkat atas yang wajib (Inti)** dan **5 fitur opsional tingkat atas** (`Perpanjangan`, `Reservasi`, `RiwayatPeminjaman`, `Notifikasi`, `Laporan`), ditambah **2 fitur anak** di bawah grup OR (`NotifikasiInApp` dan `NotifikasiEmail`). Terdapat **1 grup pilihan OR** (pada fitur `Notifikasi`) dan tidak ada grup XOR, serta **2 batasan lintas-pohon** (`C1` dan `C2`).

Struktur pohon fitur beserta pemetaan kunci JSON pada objek `features` di file konfigurasi produk:

```text
KampusLib (akar lini produk)
├── Autentikasi            (wajib / Inti)   kunci config: autentikasi
├── ManajemenAnggota       (wajib / Inti)   kunci config: manajemenAnggota
├── KatalogBukuEksemplar   (wajib / Inti)   kunci config: katalogBukuEksemplar
├── Peminjaman             (wajib / Inti)   kunci config: peminjaman
├── Pengembalian           (wajib / Inti)   kunci config: pengembalian
├── PengelolaanDenda       (wajib / Inti)   kunci config: pengelolaanDenda
├── Perpanjangan           (opsional)       kunci config: perpanjangan
├── Laporan                (opsional)       kunci config: laporan
├── RiwayatPeminjaman      (opsional)       kunci config: riwayatPeminjaman
├── Reservasi              (opsional)       kunci config: reservasi
└── Notifikasi             (opsional)       kunci config: notifikasi
    └── (Grup OR — pilih minimal satu jika Notifikasi dipilih)
        ├── NotifikasiInApp   kunci config: notifikasiInApp
        └── NotifikasiEmail   kunci config: notifikasiEmail (Belum dikerjakan)
```

**Diagram model fitur**

<div class="diagram-landscape">
<img src="diagram/model-fitur.png" alt="Diagram model fitur KampusLib" />
<p class="caption">Gambar 2 — Diagram model fitur KampusLib lengkap dengan notasi wajib, opsional, grup OR, dan batasan lintas-pohon C1 dan C2.</p>
</div>

### 4.1 Cara membaca model

- **Grup OR pada `Notifikasi`**: jika fitur `Notifikasi` dipilih, minimal satu dari `NotifikasiInApp` atau `NotifikasiEmail` harus dipilih, dan keduanya boleh dipilih bersamaan. Jika `Notifikasi` tidak dipilih, kedua fitur anak (`NotifikasiInApp` dan `NotifikasiEmail`) tidak boleh dipilih.
- **Grup XOR**: model fitur KampusLib tidak menggunakan grup XOR karena pemilihan jenis notifikasi tidak bersifat saling meniadakan (produk dapat memiliki notifikasi dalam aplikasi saja, notifikasi email saja, atau keduanya).
- **Fitur wajib dan alasannya**: keenam fitur Inti tidak memerlukan alasan khusus perbedaan karena seluruhnya dibutuhkan agar sirkulasi dasar berjalan secara sah dan tercatat. `Autentikasi` wajib untuk membedakan hak akses pustakawan dan anggota; `ManajemenAnggota` dan `KatalogBukuEksemplar` wajib sebagai data induk; `Peminjaman`, `Pengembalian`, dan `PengelolaanDenda` merupakan inti proses sirkulasi sesuai domain Tugas 1.

### 4.2 Batasan lintas-pohon

| ID | Aturan | Formula | Alasan |
|---|---|---|---|
| C1 | Reservasi membutuhkan Notifikasi | `Reservasi => Notifikasi` | Anggota yang mengajukan reservasi perlu mendapatkan pemberitahuan mengenai status reservasinya (contoh: reservasi tercatat atau buku tersedia), sehingga fitur induk notifikasi wajib menyertai fitur reservasi. |
| C2 | Laporan membutuhkan RiwayatPeminjaman | `Laporan => RiwayatPeminjaman` | Laporan rekap peminjaman dan denda direkap dari data riwayat transaksi peminjaman; mematikan riwayat sambil menyalakan laporan akan menghilangkan dasar data laporan. |

Selain C1 dan C2, validator konfigurasi juga menegakkan konsistensi grup OR dan struktur pohon: (a) `notifikasi` bernilai `true` jika dan hanya jika `notifikasiInApp` atau `notifikasiEmail` bernilai `true`; (b) keenam fitur wajib selalu bernilai `true` dan tidak boleh dimatikan melalui file konfigurasi.

### 4.3 Contoh konfigurasi produk

Tiga konfigurasi berikut seluruhnya valid terhadap batasan model fitur. P1 (Kampus-Lite) adalah produk valid terkecil karena hanya memuat keenam fitur wajib tanpa satu pun fitur opsional.

| Fitur | P1 Kampus-Lite | P2 Kampus-Standar | P3 Kampus-Pro |
|---|:---:|:---:|:---:|
| Autentikasi | Ya | Ya | Ya |
| ManajemenAnggota | Ya | Ya | Ya |
| KatalogBukuEksemplar | Ya | Ya | Ya |
| Peminjaman | Ya | Ya | Ya |
| Pengembalian | Ya | Ya | Ya |
| PengelolaanDenda | Ya | Ya | Ya |
| Perpanjangan | – | Ya | Ya |
| Reservasi | – | Ya | Ya |
| RiwayatPeminjaman | – | Ya | Ya |
| Notifikasi | – | Ya | Ya |
| NotifikasiInApp | – | Ya | Ya |
| NotifikasiEmail | – | – | – |
| Laporan | – | – | Ya |
| Grup OR Notifikasi | – | InApp | InApp |

Contoh pengguna untuk setiap produk:

- **P1 Kampus-Lite**: perpustakaan unit/program studi kecil yang hanya membutuhkan pencatatan peminjaman, pengembalian, dan denda secara sederhana tanpa layanan antrean atau laporan tambahan. **Direncanakan untuk di-deploy sebagai URL publik pertama.**
- **P2 Kampus-Standar**: perpustakaan fakultas yang sudah membutuhkan layanan perpanjangan online, reservasi buku yang sedang dipinjam, notifikasi dalam aplikasi, dan riwayat pinjam anggota, tetapi belum memerlukan laporan rekap khusus. **Konfigurasi contoh valid ketiga di SRS (tidak wajib di-deploy).**
- **P3 Kampus-Pro**: perpustakaan pusat universitas yang membutuhkan seluruh fitur variabel yang dikerjakan kelompok, termasuk rekap laporan peminjaman dan denda. **Direncanakan untuk di-deploy sebagai URL publik kedua.**

Verifikasi validitas ketiga konfigurasi terhadap batasan:

- **C1 (`Reservasi => Notifikasi`)**: pada P1 keduanya tidak dipilih; pada P2 dan P3 keduanya dipilih. Tidak ada konfigurasi yang memiliki `Reservasi = Ya` dan `Notifikasi = –`.
- **C2 (`Laporan => RiwayatPeminjaman`)**: pada P1 dan P2 `Laporan = –`; pada P3 `Laporan = Ya` dan `RiwayatPeminjaman = Ya`. Tidak ada konfigurasi yang memiliki `Laporan = Ya` dan `RiwayatPeminjaman = –`.
- **Konsistensi grup OR `Notifikasi`**: pada P1 induk maupun anak bernilai tidak dipilih; pada P2 dan P3 induk dipilih dan `NotifikasiInApp` dipilih (satu pilihan OR terpenuhi).
- **Fitur yang belum dikerjakan**: `NotifikasiEmail` (`FR-NTF-02`) belum dikerjakan dan pada ketiga contoh konfigurasi bernilai tidak dipilih, sehingga produk yang di-deploy tidak memuat fitur setengah jadi. Perbedaan fitur yang tampil jelas antara P1 (Lite) dan P3 (Pro) saat di-deploy adalah **5 fitur variabel**: Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, dan Laporan.

---

## 5. Kebutuhan fungsional

Ada **25** kebutuhan fungsional dalam **12** area. **16** di antaranya Inti (ada di semua produk dan seluruhnya berprioritas Must); **9** sisanya hanya ada jika fiturnya dipilih, yaitu kebutuhan milik fitur variabel Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, NotifikasiEmail, dan Laporan. Seluruh kebutuhan Inti dan **5 fitur variabel** (Perpanjangan, Reservasi, RiwayatPeminjaman, NotifikasiInApp, Laporan — melampaui syarat minimal 3 fitur variabel) masuk dalam cakupan implementasi kelompok. Satu fitur variabel, yaitu **NotifikasiEmail (`FR-NTF-02`), ditandai secara eksplisit sebagai Belum dikerjakan** pada tabel 5.11 di bawah.

### 5.1 Konfigurasi Produk

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-CFG-01 | Sistem membaca file konfigurasi produk saat dinyalakan dan memeriksanya terhadap model fitur. Jika ada batasan yang dilanggar, sistem tidak berjalan dan menyebutkan batasan tersebut. | Inti | Must |
| FR-CFG-02 | Layar, menu, dan endpoint API milik fitur yang tidak dipilih disembunyikan (pada UI) dan ditolak aksesnya (pada API). | Inti | Must |

### 5.2 Autentikasi

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-AUTH-01 | Pengguna dapat masuk (login) ke aplikasi menggunakan email dan kata sandi sesuai perannya (pustakawan, mahasiswa, atau dosen). | Inti | Must |
| FR-AUTH-02 | Pengguna dapat keluar (logout) dari aplikasi sehingga sesi aktifnya diakhiri. | Inti | Must |
| FR-AUTH-03 | Sistem dapat membatasi akses halaman dan operasi API berdasarkan peran pengguna yang sedang login. | Inti | Must |

### 5.3 Manajemen Anggota

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-AGT-01 | Pustakawan dapat mendaftarkan anggota baru (mahasiswa atau dosen) dengan mengisi identitas dan kategori aturan peminjamannya. | Inti | Must |
| FR-AGT-02 | Pustakawan dapat mengubah data anggota dan mengubah status keanggotaan menjadi aktif atau nonaktif. | Inti | Must |
| FR-AGT-03 | Pustakawan dapat melihat daftar anggota dan detail masing-masing anggota. | Inti | Must |

### 5.4 Katalog Buku dan Eksemplar

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-KTG-01 | Pustakawan dapat menambah dan mengubah data buku beserta pengarangnya. | Inti | Must |
| FR-KTG-02 | Pustakawan dapat menambah data eksemplar serta mengubah lokasi rak dan kondisi eksemplar. | Inti | Must |
| FR-KTG-03 | Pengguna dapat mencari dan melihat katalog buku beserta jumlah eksemplar yang tersedia. | Inti | Must |

### 5.5 Peminjaman

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-PJM-01 | Pustakawan dapat mencatat transaksi peminjaman untuk anggota aktif dengan memilih satu atau beberapa eksemplar berstatus tersedia. | Inti | Must |
| FR-PJM-02 | Sistem dapat menetapkan tanggal jatuh tempo dan memvalidasi batas jumlah buku anggota berdasarkan AturanPeminjaman. | Inti | Must |

### 5.6 Pengembalian

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-KMB-01 | Pustakawan dapat mencatat pengembalian item peminjaman dan memperbarui status eksemplar sesuai kondisi fisiknya saat kembali. | Inti | Must |

### 5.7 Pengelolaan Denda

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-DND-01 | Sistem dapat menghitung dan mencatat denda keterlambatan secara otomatis ketika pengembalian dilakukan melewati tanggal jatuh tempo. | Inti | Must |
| FR-DND-02 | Pustakawan dapat mengubah jenis/nominal denda (termasuk kerusakan atau kehilangan) dan memperbarui status denda menjadi lunas. | Inti | Must |

### 5.8 Perpanjangan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-PRP-01 | Anggota dapat mengajukan perpanjangan masa pinjam untuk item peminjaman miliknya sebelum tanggal jatuh tempo. | Perpanjangan | Must |
| FR-PRP-02 | Sistem dapat memvalidasi batas jumlah perpanjangan berdasarkan AturanPeminjaman dan memperbarui tanggal jatuh tempo item ketika perpanjangan disetujui. | Perpanjangan | Should |

### 5.9 Reservasi

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-RSV-01 | Anggota dapat mengajukan reservasi terhadap judul buku yang seluruh eksemplarnya sedang tidak tersedia. | Reservasi | Must |
| FR-RSV-02 | Pustakawan dapat melihat daftar reservasi dan memperbarui status reservasi menjadi dipenuhi atau dibatalkan. | Reservasi | Should |

### 5.10 Riwayat Peminjaman

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-RWT-01 | Anggota dapat melihat riwayat peminjaman miliknya sendiri yang memuat tanggal pinjam, tanggal jatuh tempo, dan tanggal pengembalian. | RiwayatPeminjaman | Must |
| FR-RWT-02 | Pustakawan dapat melihat riwayat peminjaman seluruh anggota. | RiwayatPeminjaman | Should |

### 5.11 Notifikasi

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-NTF-01 | Anggota dapat melihat daftar notifikasi dalam aplikasi terkait peminjaman, perpanjangan, reservasi, dan denda serta menandainya sebagai sudah dibaca. | NotifikasiInApp | Must |
| FR-NTF-02 | Sistem dapat mengirim pemberitahuan peristiwa penting melalui email ke alamat email anggota. **Belum dikerjakan.** | NotifikasiEmail | Could |

### 5.12 Laporan

| ID | Kebutuhan | Fitur | Prioritas |
|---|---|---|---|
| FR-LPR-01 | Pustakawan dapat melihat laporan rekap jumlah peminjaman dan total nilai denda berdasarkan rentang tanggal. | Laporan | Must |

### 5.13 Kriteria penerimaan untuk kebutuhan utama

Skenario berikut ditulis dalam format Gherkin Bahasa Indonesia. Skenario disediakan untuk seluruh kebutuhan berprioritas **Must** (21 kebutuhan) ditambah kebutuhan **Should** yang masuk cakupan implementasi (3 kebutuhan), sehingga setiap kebutuhan yang dikerjakan kelompok memiliki kriteria penerimaan.

#### FR-CFG-01 — Validasi file konfigurasi saat startup

```gherkin
# language: id
Fitur: Validasi konfigurasi produk (FR-CFG-01)
  Skenario: Aplikasi menolak konfigurasi yang melanggar batasan C1
    Dengan file konfigurasi yang mengatur reservasi aktif dan notifikasi nonaktif
    Ketika aplikasi dinyalakan
    Maka aplikasi gagal menjalankan server
    Dan pesan kesalahan menyebutkan batasan C1 yang dilanggar
```

#### FR-CFG-02 — Penyembunyian fitur nonaktif

```gherkin
# language: id
Fitur: Penyembunyian fitur tidak dipilih (FR-CFG-02)
  Skenario: Produk Kampus-Lite menyembunyikan fitur variabel
    Dengan aplikasi berjalan dengan PRODUCT_CONFIG bernilai kampus-lite
    Ketika pustakawan membuka halaman utama aplikasi
    Maka menu Reservasi, Perpanjangan, Riwayat, Notifikasi, dan Laporan tidak ditampilkan
    Ketika pustakawan mengakses endpoint GET /api/reservasi secara langsung
    Maka server menolak permintaan dengan status fitur tidak aktif
```

#### FR-AUTH-01 — Login pengguna

```gherkin
# language: id
Fitur: Login pengguna (FR-AUTH-01)
  Skenario: Login berhasil dengan akun demo yang valid
    Dengan akun pustakawan demo terdaftar dan berstatus aktif
    Ketika pengguna mengirim email dan kata sandi yang benar pada halaman login
    Maka sistem membuat sesi login untuk peran pustakawan
    Dan pengguna diarahkan ke halaman utama sesuai perannya
```

#### FR-AUTH-02 — Logout pengguna

```gherkin
# language: id
Fitur: Logout pengguna (FR-AUTH-02)
  Skenario: Logout mengakhiri sesi pengguna
    Dengan pengguna sedang login sebagai pustakawan
    Ketika pengguna menekan tombol logout
    Maka sesi pengguna dihapus
    Dan pengguna diarahkan kembali ke halaman login
```

#### FR-AUTH-03 — Otorisasi peran

```gherkin
# language: id
Fitur: Pembatasan akses berdasarkan peran (FR-AUTH-03)
  Skenario: Mahasiswa tidak dapat mengakses fungsi pustakawan
    Dengan pengguna sedang login sebagai mahasiswa
    Ketika mahasiswa mengakses endpoint POST /api/peminjaman
    Maka server menolak permintaan dengan kode status 403
```

#### FR-AGT-01 — Pendaftaran anggota

```gherkin
# language: id
Fitur: Pendaftaran anggota (FR-AGT-01)
  Skenario: Pustakawan berhasil mendaftarkan mahasiswa baru
    Dengan pustakawan sedang login
    Ketika pustakawan mengisi nama, NIM, email, dan kategori aturan mahasiswa lalu menyimpan
    Maka data anggota mahasiswa baru tersimpan di basis data dengan status AKTIF
```

#### FR-AGT-02 — Perubahan status anggota

```gherkin
# language: id
Fitur: Perubahan status anggota (FR-AGT-02)
  Skenario: Anggota nonaktif tidak dapat meminjam
    Dengan seorang anggota telah diubah statusnya menjadi NONAKTIF oleh pustakawan
    Ketika pustakawan mencatat peminjaman baru untuk anggota tersebut
    Maka sistem menolak peminjaman dengan pesan bahwa anggota tidak aktif
```

#### FR-AGT-03 — Melihat daftar dan detail anggota

```gherkin
# language: id
Fitur: Daftar dan detail anggota (FR-AGT-03)
  Skenario: Pustakawan membuka detail anggota
    Dengan terdapat minimal satu data anggota terdaftar
    Ketika pustakawan membuka daftar anggota lalu memilih salah satu anggota
    Maka sistem menampilkan detail identitas dan jumlah pinjaman aktif anggota tersebut
```

#### FR-KTG-01 — Pengelolaan data buku

```gherkin
# language: id
Fitur: Pengelolaan buku (FR-KTG-01)
  Skenario: Pustakawan menambah buku baru
    Dengan pustakawan sedang login
    Ketika pustakawan menambahkan buku dengan ISBN, judul, penerbit, tahun terbit, dan pengarang
    Maka buku tersimpan dan dapat ditemukan melalui halaman katalog
```

#### FR-KTG-02 — Pengelolaan eksemplar

```gherkin
# language: id
Fitur: Pengelolaan eksemplar (FR-KTG-02)
  Skenario: Menambah eksemplar dan mengubah lokasi rak
    Dengan sebuah buku sudah terdaftar pada katalog
    Ketika pustakawan menambah satu eksemplar baru dan kemudian mengubah lokasi raknya
    Maka eksemplar tersimpan dengan status awal TERSEDIA dan lokasi rak terbaru
```

#### FR-KTG-03 — Pencarian katalog dan ketersediaan

```gherkin
# language: id
Fitur: Ketersediaan katalog (FR-KTG-03)
  Skenario: Melihat jumlah eksemplar tersedia
    Dengan sebuah judul buku memiliki dua eksemplar dengan satu berstatus DIPINJAM dan satu TERSEDIA
    Ketika pengguna mencari judul buku tersebut pada halaman katalog
    Maka sistem menampilkan buku tersebut dengan keterangan satu eksemplar tersedia
```

#### FR-PJM-01 — Pencatatan peminjaman

```gherkin
# language: id
Fitur: Pencatatan peminjaman (FR-PJM-01)
  Skenario: Peminjaman eksemplar tersedia berhasil dicatat
    Dengan anggota berstatus AKTIF dan eksemplar berstatus TERSEDIA
    Ketika pustakawan mencatat peminjaman untuk anggota tersebut
    Maka transaksi Peminjaman dan ItemPeminjaman tersimpan
    Dan status eksemplar berubah menjadi DIPINJAM
```

#### FR-PJM-02 — Batas kuota dan jatuh tempo

```gherkin
# language: id
Fitur: Aturan batas pinjam dan jatuh tempo (FR-PJM-02)
  Skenario: Peminjaman melebihi kuota ditolak
    Dengan aturan mahasiswa membatasi maksimal 3 buku dan lama pinjam 14 hari
    Dan anggota mahasiswa tersebut sudah memiliki 3 item yang masih dipinjam
    Ketika pustakawan mencatat peminjaman satu buku tambahan
    Maka sistem menolak peminjaman dan menyebutkan batas maksimum buku
```

#### FR-KMB-01 — Pencatatan pengembalian

```gherkin
# language: id
Fitur: Pencatatan pengembalian (FR-KMB-01)
  Skenario: Pengembalian tepat waktu mengembalikan status eksemplar
    Dengan item peminjaman berstatus DIPINJAM dan belum melewati jatuh tempo
    Ketika pustakawan mencatat pengembalian dengan kondisi baik
    Maka record Pengembalian tersimpan dan status item menjadi DIKEMBALIKAN
    Dan status eksemplar kembali menjadi TERSEDIA tanpa denda keterlambatan
```

#### FR-DND-01 — Perhitungan denda keterlambatan

```gherkin
# language: id
Fitur: Denda keterlambatan otomatis (FR-DND-01)
  Skenario: Pengembalian terlambat tiga hari menimbulkan denda
    Dengan tarif denda keterlambatan sebesar 2000 Rupiah per hari
    Dan item peminjaman dikembalikan 3 hari setelah tanggal jatuh tempo
    Ketika pustakawan mencatat pengembalian
    Maka sistem membuat catatan Denda sebesar 6000 Rupiah dengan status BELUM_LUNAS
```

#### FR-DND-02 — Pelunasan dan jenis denda

```gherkin
# language: id
Fitur: Pengelolaan status denda (FR-DND-02)
  Skenario: Pustakawan memperbarui denda menjadi lunas
    Dengan anggota memiliki catatan denda berstatus BELUM_LUNAS
    Ketika pustakawan menandai denda tersebut telah dibayar
    Maka status denda berubah menjadi LUNAS
```

#### FR-PRP-01 — Pengajuan perpanjangan

```gherkin
# language: id
Fitur: Perpanjangan peminjaman (FR-PRP-01)
  Skenario: Anggota berhasil memperpanjang sebelum jatuh tempo
    Dengan fitur perpanjangan aktif dan item pinjam anggota belum jatuh tempo
    Ketika anggota mengajukan perpanjangan untuk item tersebut
    Maka tanggal jatuh tempo diperbarui dan jumlah perpanjangan bertambah satu
    Dan record Perpanjangan baru tersimpan
```

#### FR-PRP-02 — Batas jumlah perpanjangan

```gherkin
# language: id
Fitur: Batas perpanjangan (FR-PRP-02)
  Skenario: Perpanjangan melebihi batas aturan ditolak
    Dengan aturan membatasi maksimal satu kali perpanjangan
    Dan item peminjaman anggota sudah pernah diperpanjang satu kali
    Ketika anggota mengajukan perpanjangan kedua
    Maka sistem menolak perpanjangan dan tanggal jatuh tempo tidak berubah
```

#### FR-RSV-01 — Pengajuan reservasi

```gherkin
# language: id
Fitur: Reservasi buku (FR-RSV-01)
  Skenario: Anggota melakukan reservasi saat buku tidak tersedia
    Dengan fitur reservasi dan notifikasi aktif
    Dan seluruh eksemplar pada sebuah judul buku berstatus DIPINJAM
    Ketika anggota mengajukan reservasi untuk judul buku tersebut
    Maka reservasi tersimpan dengan status MENUNGGU
```

#### FR-RSV-02 — Pengelolaan antrean reservasi

```gherkin
# language: id
Fitur: Pengelolaan reservasi (FR-RSV-02)
  Skenario: Pustakawan membatalkan reservasi
    Dengan terdapat reservasi berstatus MENUNGGU milik seorang anggota
    Ketika pustakawan mengubah status reservasi menjadi DIBATALKAN
    Maka status reservasi pada daftar reservasi berubah menjadi DIBATALKAN
```

#### FR-RWT-01 — Riwayat peminjaman anggota

```gherkin
# language: id
Fitur: Riwayat peminjaman anggota (FR-RWT-01)
  Skenario: Anggota hanya melihat riwayat miliknya
    Dengan anggota A memiliki dua transaksi selesai dan anggota B memiliki satu transaksi selesai
    Ketika anggota A membuka halaman riwayat peminjaman
    Maka sistem hanya menampilkan dua transaksi milik anggota A
```

#### FR-RWT-02 — Riwayat peminjaman untuk pustakawan

```gherkin
# language: id
Fitur: Riwayat peminjaman pustakawan (FR-RWT-02)
  Skenario: Pustakawan melihat riwayat seluruh anggota
    Dengan terdapat transaksi peminjaman dari lebih dari satu anggota
    Ketika pustakawan membuka halaman riwayat peminjaman
    Maka sistem menampilkan riwayat transaksi dari seluruh anggota
```

#### FR-NTF-01 — Notifikasi dalam aplikasi

```gherkin
# language: id
Fitur: Notifikasi dalam aplikasi (FR-NTF-01)
  Skenario: Anggota menerima notifikasi setelah pengajuan reservasi
    Dengan fitur notifikasiInApp aktif
    Ketika anggota berhasil mengajukan reservasi buku
    Dan anggota membuka halaman atau panel notifikasi
    Maka tampil pesan notifikasi terkait reservasi dengan status belum dibaca
    Dan anggota dapat menandainya sebagai sudah dibaca
```

#### FR-LPR-01 — Laporan rekap

```gherkin
# language: id
Fitur: Laporan rekap peminjaman dan denda (FR-LPR-01)
  Skenario: Rekap laporan pada rentang tanggal tertentu
    Dengan fitur laporan aktif dan terdapat transaksi peminjaman beserta denda pada bulan berjalan
    Ketika pustakawan memilih rentang tanggal awal dan akhir pada halaman laporan lalu menampilkan laporan
    Maka sistem menampilkan jumlah transaksi peminjaman dan total nilai denda sesuai periode tersebut
```

Catatan: untuk `FR-NTF-02` (NotifikasiEmail), karena berstatus **Belum dikerjakan**, skenario penerimaan dan implementasinya tidak disertakan pada versi 1.0 dokumen ini.

---

## 6. Kebutuhan non-fungsional

| ID | Kategori | Kebutuhan | Cara verifikasi |
|---|---|---|---|
| NFR-01 | Kinerja | Pada beban hingga 20 pengguna serentak dan volume data hingga 1.000 judul buku, 95% permintaan API utama (katalog, daftar anggota, transaksi) memiliki waktu respons di bawah 2 detik. | Pengujian beban menggunakan skrip pengujian paralel (mis. k6 atau skrip HTTP Python/Node) dengan pencatatan persentil p95 waktu respons. |
| NFR-02 | Kegunaan | Pustakawan yang baru pertama kali menggunakan aplikasi dapat menyelesaikan alur pencatatan satu peminjaman hingga pengembalian tanpa bantuan dalam waktu maksimal 3 menit, dengan tingkat keberhasilan minimal 90% dari sedikitnya 5 penguji. | Sesi uji kegunaan terbimbing tanpa instruksi teknis dengan pencatatan waktu penyelesaian tugas dan jumlah responden yang berhasil. |
| NFR-03 | Keandalan | 100% transaksi yang gagal validasi (anggota nonaktif, kuota habis, eksemplar tidak tersedia, atau perpanjangan melebihi batas) tidak mengubah status data di basis data (atomik via transaksi basis data). | Pengujian integrasi API pada kondisi gagal validasi, lalu membandingkan isi tabel peminjaman dan eksemplar sebelum dan sesudah permintaan. |
| NFR-04 | Keamanan | 100% kata sandi pengguna disimpan sebagai hash (bcrypt atau argon2); 100% endpoint privat menolak permintaan tanpa sesi dengan HTTP 401 dan permintaan lintas peran dengan HTTP 403; seluruh URL publik menggunakan HTTPS. | Tinjauan kode bagian hashing dan uji API otomatis menggunakan daftar endpoint privat dengan dan tanpa token sesi. |
| NFR-05 | Kemudahan pemeliharaan | 100% fitur variabel diatur melalui file konfigurasi produk di folder `config/` tanpa duplikasi basis kode (tidak ada folder/fork proyek per produk) dan tanpa menambah modifikasi pada logika fitur inti saat menambah fitur variabel baru. | Tinjauan struktur repositori dan demonstrasi menjalankan 3 konfigurasi dari satu checkout repository yang sama. |
| NFR-06 | Kemudahan pengujian | Minimal 80% baris kode pada modul aturan bisnis murni (perhitungan denda, jatuh tempo, validasi batas kuota, dan validator konfigurasi) tercakup dalam unit test otomatis yang dapat dijalankan dengan satu perintah (`npm test`). | Laporan coverage dari Vitest yang dijalankan secara lokal atau pada pipeline CI GitHub Actions. |
| NFR-07 | Deployment | Minimal 2 konfigurasi produk (Kampus-Lite dan Kampus-Pro) di-deploy dari satu repositori GitHub dan commit yang sama ke 2 URL publik berbeda yang dapat diakses melalui HTTPS tanpa VPN dan tetap aktif sampai penilaian selesai. | Akses kedua URL publik dari jaringan luar (mis. data seluler tanpa VPN) serta pencocokan commit deployment pada dashboard Vercel. |

---

## 7. Antarmuka eksternal

Setiap layar dan endpoint dimiliki oleh satu fitur agar jelas apa yang hilang ketika fitur tersebut tidak dipilih. Untuk layar dan endpoint milik fitur wajib, kolom Fitur ditulis `Inti`.

### 7.1 Layar

| Layar | Pengguna | Fitur | Isi utama |
|---|---|---|---|
| Login | Semua pengguna | Inti | Input email, input kata sandi, tombol masuk, pesan kesalahan login |
| Beranda / Dasbor | Semua pengguna (menu menyesuaikan peran) | Inti | Ringkasan aktivitas, identitas produk aktif, navigasi menu berdasarkan fitur aktif dan peran |
| Daftar dan Detail Anggota | Pustakawan | Inti | Tabel anggota, form tambah/edit anggota, tombol ubah status keanggotaan |
| Katalog Buku | Semua pengguna | Inti | Kolom pencarian judul/ISBN/pengarang, kartu atau tabel buku, indikator jumlah eksemplar tersedia |
| Detail Buku dan Eksemplar | Pustakawan, Anggota | Inti | Informasi bibliografis buku, daftar eksemplar, status/kondisi/lokasi rak, form kelola eksemplar untuk pustakawan |
| Transaksi Peminjaman | Pustakawan | Inti | Pilihan anggota aktif, pemilihan eksemplar tersedia, tanggal pinjam, tanggal jatuh tempo terhitung, tombol simpan |
| Pengembalian dan Denda | Pustakawan | Inti | Daftar item sedang dipinjam, tombol proses kembali, form kondisi buku, nominal denda hasil perhitungan, status lunas |
| Reservasi | Anggota dan Pustakawan | Reservasi | Tombol ajukan reservasi pada buku habis, daftar reservasi, tombol ubah status reservasi (pustakawan) |
| Perpanjangan | Anggota dan Pustakawan | Perpanjangan | Daftar item sedang dipinjam, tanggal jatuh tempo saat ini, tombol perpanjang, jumlah sisa perpanjangan |
| Riwayat Peminjaman | Anggota dan Pustakawan | RiwayatPeminjaman | Tabel riwayat transaksi (anggota melihat miliknya, pustakawan melihat semua) beserta status |
| Notifikasi | Anggota | NotifikasiInApp | Daftar pesan notifikasi terbaru, penanda belum dibaca, tombol tandai sudah dibaca |
| Laporan | Pustakawan | Laporan | Filter rentang tanggal, ringkasan jumlah peminjaman, ringkasan total denda, tabel rekap |

### 7.2 REST API

Aturan umum:

- Autentikasi menggunakan sesi berbasis cookie HTTP-only dari NextAuth/Auth.js (Credentials provider), sehingga endpoint autentikasi mengikuti rute bawaan Auth.js di bawah `/api/auth/`. Endpoint selain `/api/auth/*` dan `GET /api/config` mewajibkan sesi login aktif.
- Format pertukaran data adalah `application/json` dengan field tanggal berformat string ISO 8601 (`YYYY-MM-DD` atau ISO datetime).
- Respons sukses memakai kode HTTP `200` (GET/PUT/PATCH) atau `201` (POST), dengan objek hasil langsung atau objek berkunci `data`. Kesalahan memakai kode HTTP `400` (input/aturan bisnis tidak valid), `401` (belum login), `403` (peran tidak sesuai), `404` (data atau fitur tidak tersedia), dan `409` (konflik status), dengan struktur `{ "error": "pesan yang dapat dibaca" }`.
- Endpoint milik fitur variabel memeriksa config fitur; jika fitur tidak dipilih, API mengembalikan HTTP `404` dengan pesan bahwa fitur tidak tersedia pada konfigurasi ini.

| Metode dan path | Kegunaan | Peran | Fitur |
|---|---|---|---|
| `GET /api/config` | Mengambil nama produk dan daftar fitur aktif untuk kebutuhan render UI | Semua (publik untuk bootstrap UI) | Inti |
| `POST /api/auth/callback/credentials` | Login dengan email dan kata sandi (pembuatan sesi Auth.js) | Semua | Inti |
| `POST /api/auth/signout` | Logout dan penghapusan sesi | Semua | Inti |
| `GET /api/auth/session` | Mengambil data sesi dan peran pengguna yang sedang login | Semua | Inti |
| `GET /api/anggota` | Daftar anggota dengan pencarian/filter status | Pustakawan | Inti |
| `POST /api/anggota` | Mendaftarkan anggota baru (mahasiswa/dosen) | Pustakawan | Inti |
| `GET /api/anggota/{id}` | Detail satu anggota beserta pinjaman aktif | Pustakawan | Inti |
| `PUT /api/anggota/{id}` | Mengubah data atau status keanggotaan anggota | Pustakawan | Inti |
| `GET /api/buku` | Daftar dan pencarian katalog buku beserta jumlah tersedia | Semua | Inti |
| `POST /api/buku` | Menambah buku baru | Pustakawan | Inti |
| `PUT /api/buku/{id}` | Mengubah data buku dan pengarang | Pustakawan | Inti |
| `GET /api/buku/{id}` | Detail buku dan daftar eksemplarnya | Semua | Inti |
| `POST /api/eksemplar` | Menambah eksemplar baru | Pustakawan | Inti |
| `PUT /api/eksemplar/{id}` | Mengubah lokasi rak atau kondisi eksemplar | Pustakawan | Inti |
| `GET /api/peminjaman` | Daftar transaksi peminjaman | Pustakawan | Inti |
| `POST /api/peminjaman` | Mencatat peminjaman baru | Pustakawan | Inti |
| `POST /api/pengembalian` | Mencatat pengembalian item dan memicu hitung denda | Pustakawan | Inti |
| `GET /api/denda` | Daftar denda (pustakawan: semua; anggota: milik sendiri) | Semua | Inti |
| `PUT /api/denda/{id}` | Mengubah nominal/jenis atau status lunas denda | Pustakawan | Inti |
| `POST /api/item-peminjaman/{id}/perpanjang` | Mengajukan perpanjangan item peminjaman | Anggota, Pustakawan | Perpanjangan |
| `GET /api/reservasi` | Daftar reservasi | Anggota (milik sendiri), Pustakawan (semua) | Reservasi |
| `POST /api/reservasi` | Mengajukan reservasi buku | Anggota | Reservasi |
| `PUT /api/reservasi/{id}` | Mengubah status reservasi | Pustakawan | Reservasi |
| `GET /api/riwayat` | Daftar riwayat peminjaman | Anggota (milik sendiri), Pustakawan (semua) | RiwayatPeminjaman |
| `GET /api/notifikasi` | Daftar notifikasi in-app milik anggota | Anggota | NotifikasiInApp |
| `PUT /api/notifikasi/{id}/baca` | Menandai notifikasi sudah dibaca | Anggota | NotifikasiInApp |
| `GET /api/laporan?dari=YYYY-MM-DD&sampai=YYYY-MM-DD` | Mengambil rekap laporan periode | Pustakawan | Laporan |

Catatan penulisan path: tanda `{id}` pada tabel di atas menunjukkan parameter path URI yang nilainya diganti dengan ID data saat request dikirim. Pada implementasi Next.js parameter dinamis ini dipetakan ke folder dinamis framework (penulisan nama folder mengikuti konvensi framework Next.js).

Contoh request dan response 1 — membaca konfigurasi produk (contoh ringkas untuk P1 Kampus-Lite; field `features` lengkap berisi 13 kunci boolean sesuai objek `features` pada file config):

```http
GET /api/config HTTP/1.1
Accept: application/json
```

```json
{
  "product": "kampus-lite",
  "productName": "Kampus Lite",
  "environment": "kampus-lite",
  "features": {
    "autentikasi": true,
    "manajemenAnggota": true,
    "katalogBukuEksemplar": true,
    "peminjaman": true,
    "pengembalian": true,
    "pengelolaanDenda": true,
    "perpanjangan": false,
    "reservasi": false,
    "riwayatPeminjaman": false,
    "notifikasi": false,
    "notifikasiInApp": false,
    "notifikasiEmail": false,
    "laporan": false
  }
}
```

Contoh request dan response 2 — mencatat peminjaman satu eksemplar (pencatatan beberapa buku sekaligus dalam satu transaksi menggunakan struktur transaksi yang sama dengan daftar item peminjaman, diproses atomik dalam satu transaksi basis data):

```http
POST /api/peminjaman HTTP/1.1
Content-Type: application/json

{
  "anggotaId": "anggota-001",
  "eksemplarId": "eksemplar-001",
  "tanggalPinjam": "2026-12-29"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json
```

```json
{
  "id": "peminjaman-001",
  "status": "AKTIF",
  "anggotaId": "anggota-001",
  "tanggalJatuhTempo": "2027-01-12",
  "statusEksemplar": "DIPINJAM"
}
```

Contoh request dan response 3 — menolak fitur nonaktif:

```http
POST /api/item-peminjaman/item-001/perpanjang HTTP/1.1
Content-Type: application/json
```

```json
{}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{ "error": "Fitur Perpanjangan tidak tersedia pada konfigurasi produk ini." }
```

**Antarmuka perangkat lunak dan basis data**

- **Prisma ORM + PostgreSQL**: skema model domain dipetakan ke tabel `Perpustakaan`, `Pustakawan`, `Anggota` (dengan field diskriminator `peran` dan kolom opsional `nim`, `programStudi`, `nidn`, `departemen` untuk menghindari tabel warisan yang rumit, tetap direpresentasikan sebagai konsep Anggota–Mahasiswa–Dosen pada diagram domain), `AturanPeminjaman`, `Buku`, `Pengarang` (beserta tabel relasi many-to-many buku–pengarang), `Eksemplar`, `Peminjaman`, `ItemPeminjaman`, `Perpanjangan`, `Pengembalian`, `Denda`, `Reservasi`, dan `Notifikasi`.
- **Modul konfigurasi**: `src/lib/config.ts` membaca file `config/<PRODUCT_CONFIG>.json` dan memvalidasi skema/batasan fitur menggunakan validator (mis. Zod atau fungsi validasi murni TypeScript).
- **Variabel lingkungan deployment**: `PRODUCT_CONFIG` (nama konfigurasi produk, mis. `kampus-lite`), `DATABASE_URL` (koneksi PostgreSQL per lingkungan), dan `AUTH_SECRET` (rahasia sesi login).

---

## 8. Matriks keterlacakan

Matriks ini memuat satu baris untuk setiap fitur pada model variabilitas, ditambah satu baris untuk kebutuhan konfigurasi lintas fitur (`Inti`) agar seluruh ID kebutuhan fungsional tercakup minimal satu kali. Setiap baris fitur memiliki minimal satu kebutuhan fungsional.

| Fitur | Jenis | Kebutuhan | Kelas domain | Endpoint |
|---|---|---|---|---|
| Inti | Wajib | FR-CFG-01, FR-CFG-02 | Seluruh modul domain (melalui validator konfigurasi) | `GET /api/config` dan seluruh endpoint |
| Autentikasi | Wajib | FR-AUTH-01, FR-AUTH-02, FR-AUTH-03 | Pustakawan, Anggota | `/api/auth/*` |
| ManajemenAnggota | Wajib | FR-AGT-01, FR-AGT-02, FR-AGT-03 | Anggota, Mahasiswa, Dosen, AturanPeminjaman | `GET/POST /api/anggota`, `GET/PUT /api/anggota/{id}` |
| KatalogBukuEksemplar | Wajib | FR-KTG-01, FR-KTG-02, FR-KTG-03 | Buku, Pengarang, Eksemplar, Perpustakaan | `GET/POST/PUT /api/buku`, `POST/PUT /api/eksemplar` |
| Peminjaman | Wajib | FR-PJM-01, FR-PJM-02 | Peminjaman, ItemPeminjaman, Eksemplar, Anggota, Pustakawan, AturanPeminjaman | `GET/POST /api/peminjaman` |
| Pengembalian | Wajib | FR-KMB-01 | Pengembalian, ItemPeminjaman, Eksemplar, Pustakawan | `POST /api/pengembalian` |
| PengelolaanDenda | Wajib | FR-DND-01, FR-DND-02 | Denda, ItemPeminjaman, AturanPeminjaman | `GET/PUT /api/denda` |
| Perpanjangan | Opsional | FR-PRP-01, FR-PRP-02 | Perpanjangan, ItemPeminjaman, AturanPeminjaman | `POST /api/item-peminjaman/{id}/perpanjang` |
| Laporan | Opsional | FR-LPR-01 | Peminjaman, ItemPeminjaman, Denda | `GET /api/laporan` |
| RiwayatPeminjaman | Opsional | FR-RWT-01, FR-RWT-02 | Peminjaman, ItemPeminjaman, Pengembalian | `GET /api/riwayat` |
| Reservasi | Opsional | FR-RSV-01, FR-RSV-02 | Reservasi, Buku, Anggota | `GET/POST/PUT /api/reservasi` |
| Notifikasi | Opsional | FR-NTF-01, FR-NTF-02 | Notifikasi, Anggota | `GET /api/notifikasi` (pengiriman email belum diimplementasikan) |
| NotifikasiInApp | OR | FR-NTF-01 | Notifikasi, Anggota | `GET /api/notifikasi`, `PUT /api/notifikasi/{id}/baca` |
| NotifikasiEmail | OR (Belum dikerjakan) | FR-NTF-02 | Notifikasi, Anggota | — (belum diimplementasikan) |

Catatan keterlacakan:

- Total FR pada bagian 5: **25 ID** (FR-CFG 2, FR-AUTH 3, FR-AGT 3, FR-KTG 3, FR-PJM 2, FR-KMB 1, FR-DND 2, FR-PRP 2, FR-RSV 2, FR-RWT 2, FR-NTF 2, FR-LPR 1). Keseluruhan 25 ID muncul minimal satu kali pada tabel matriks di atas.
- Implementasi dan keterlacakan di repositori: ID FR ditulis pada pesan commit (contoh `feat(FR-PJM-01): implementasi pencatatan peminjaman`), pada issue GitHub, serta pada nama file/deskripsi test (contoh `peminjaman.FR-PJM-01.test.ts`). Bukti pemetaan akhir diperbarui setelah implementasi selesai.

---

## 9. Lampiran: teknologi dan rencana pengembangan

### 9.1 Teknologi yang dipakai

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS | Satu proyek dengan backend, bahasa seragam TypeScript, dan UI mudah dibuat kondisional berdasarkan konfigurasi fitur. |
| Backend | Next.js Route Handlers (Node.js runtime), TypeScript | Endpoint REST berada dalam satu basis kode tanpa perlu menyebarkan backend terpisah; aturan bisnis mudah diuji unit. |
| Basis data | PostgreSQL pada Neon atau Supabase dengan Prisma ORM | PostgreSQL adalah basis data relasional yang sesuai dengan 16 kelas domain berelasi; Prisma menyederhanakan skema, migrasi, dan seed. |
| Autentikasi | Auth.js / NextAuth (Credentials provider) dengan bcrypt | Mendukung login email dan kata sandi per peran dengan sesi cookie HTTP-only yang aman dan mudah dipakai untuk akun demo. |
| Pengujian | Vitest (uji unit dan validasi aturan/config) serta pengujian API/manual end-to-end terstruktur | Cepat dijalankan lokal dan dapat menghasilkan laporan coverage untuk NFR-06. |
| Hosting | Vercel (dua project deployment dari satu repo GitHub) + PostgreSQL terkelola (Neon/Supabase) | Gratis/hemat biaya untuk proyek kuliah, mendukung dua URL publik dengan variabel lingkungan berbeda (`PRODUCT_CONFIG`) tanpa memisahkan kode. |
| Pemodelan fitur | Diagram pohon fitur kustom (SVG vektor) dan penulisan formula batasan di SRS; opsi tambahan FeatureIDE | Menghasilkan diagram model fitur dengan notasi wajib, opsional, busur OR, dan panah batasan lintas-pohon yang jelas pada dokumen PDF. |

### 9.2 Cara variabilitas diwujudkan

- **Pemisahan fitur di kode**: fitur variabel diorganisasikan sebagai modul tersendiri per fitur pada folder domain/modul masing-masing (mis. handler perpanjangan, reservasi, riwayat, notifikasi, dan laporan). Modul Inti tidak di-copy per produk. Fungsi penjaga (`assertFeatureEnabled` untuk backend dan hook/helper pembaca konfigurasi untuk frontend) menyaring panggilan fitur berdasarkan config.
- **Lokasi dan format file konfigurasi**: konfigurasi disimpan sebagai file JSON pada folder `config/` di root repository, yaitu `config/kampus-lite.json`, `config/kampus-standar.json`, dan `config/kampus-pro.json`. Variabel lingkungan `PRODUCT_CONFIG` menentukan nama file yang dimuat (mis. nilai `kampus-lite` memuat `config/kampus-lite.json`).
- **Validator batasan**: fungsi validasi di `src/lib/config.ts` dijalankan saat aplikasi start dan setiap kali config dibaca. Validator memeriksa: (1) keenam kunci fitur Inti wajib bernilai `true`; (2) konsistensi grup OR (`notifikasi` aktif jika dan hanya jika salah satu atau kedua anak OR aktif); (3) C1 (`reservasi` hanya `true` jika `notifikasi` juga `true`); dan (4) C2 (`laporan` hanya `true` jika `riwayatPeminjaman` juga `true`). Jika salah satu gagal, fungsi melempar error yang menyebutkan ID batasan (C1 atau C2) sehingga proses server berhenti (FR-CFG-01).
- **Cara frontend tahu fitur yang aktif**: frontend mengambil konfigurasi publik melalui endpoint `GET /api/config` (atau prop dari Server Component yang memanggil fungsi `getProductConfig()`). Nilai pada objek `features` menentukan apakah menu dan tombol/halaman fitur variabel dirender (FR-CFG-02). Karena pengamanan di backend juga memeriksa config, pengguna tidak dapat memanggil API fitur nonaktif hanya dengan mengakses URL langsung.
- **Cara menjalankan dan mengganti produk**: pada lingkungan lokal, ubah nilai `PRODUCT_CONFIG` di `.env` menjadi `kampus-lite`, `kampus-standar`, atau `kampus-pro` lalu jalankan ulang server (`npm run dev`). Pada cloud Vercel, dibuat dua project dari repositori yang sama: project pertama diberi env `PRODUCT_CONFIG=kampus-lite` dan project kedua diberi env `PRODUCT_CONFIG=kampus-pro` (masing-masing dengan `DATABASE_URL` yang sesuai).

Contoh file konfigurasi untuk produk P3 Kampus-Pro (isi lengkap sesuai `config/kampus-pro.json`):

```json
{
  "product": "Kampus Pro",
  "environment": "kampus-pro",
  "features": {
    "autentikasi": true,
    "manajemenAnggota": true,
    "katalogBukuEksemplar": true,
    "peminjaman": true,
    "pengembalian": true,
    "pengelolaanDenda": true,
    "perpanjangan": true,
    "reservasi": true,
    "riwayatPeminjaman": true,
    "notifikasi": true,
    "notifikasiInApp": true,
    "notifikasiEmail": false,
    "laporan": true
  }
}
```

### 9.3 Rencana pengembangan

Rencana pengembangan disusun dengan prinsip membangun Inti terlebih dahulu, merilis produk terkecil (P1) secepatnya, lalu menambahkan fitur variabel per kelompok, dan menutup dengan pengujian seluruh konfigurasi.

1. **Iterasi 1 — Persiapan dan domain**: inisialisasi repo GitHub, setup Next.js + TypeScript + Tailwind, model Prisma 16 kelas domain, seed data awal dan akun demo per peran, pembuatan loader serta validator config (`FR-CFG-01`).
2. **Iterasi 2 — Fondasi keamanan dan data induk**: implementasi autentikasi per peran (`FR-AUTH-01` s.d. `FR-AUTH-03`), API dan halaman anggota (`FR-AGT-01` s.d. `FR-AGT-03`), serta katalog buku dan eksemplar (`FR-KTG-01` s.d. `FR-KTG-03`).
3. **Iterasi 3 — Transaksi sirkulasi inti**: implementasi pencatatan peminjaman dan aturan jatuh tempo/kuota (`FR-PJM-01`, `FR-PJM-02`), pengembalian (`FR-KMB-01`), serta denda (`FR-DND-01`, `FR-DND-02`).
4. **Iterasi 4 — Rilis P1 (Kampus-Lite)**: penegakan penyembunyian menu/API fitur nonaktif (`FR-CFG-02`), uji konfigurasi `kampus-lite`, dan deploy P1 ke Vercel sebagai kandidat link publik pertama.
5. **Iterasi 5 — Fitur variabel kelompok pertama (sirkulasi tambahan)**: implementasi Perpanjangan (`FR-PRP-01`, `FR-PRP-02`) dan Reservasi (`FR-RSV-01`, `FR-RSV-02`) yang terikat pada constraint C1 dengan Notifikasi.
6. **Iterasi 6 — Rilis P2 (Kampus-Standar) dan Notifikasi In-App**: implementasi NotifikasiInApp (`FR-NTF-01`) dan RiwayatPeminjaman (`FR-RWT-01`, `FR-RWT-02`); pengujian lokal konfigurasi `kampus-standar` (P2) sebagai produk contoh ketiga yang valid.
7. **Iterasi 7 — Rilis P3 (Kampus-Pro) dan deploy kedua**: implementasi Laporan (`FR-LPR-01`), pengujian konfigurasi `kampus-pro` (P3), dan deploy P3 sebagai project Vercel kedua dari repo/commit yang sama. Fitur NotifikasiEmail (`FR-NTF-02`) tetap berstatus **Belum dikerjakan** kecuali tim memutuskan menambahkannya sebelum pengumpulan dengan memperbarui SRS dan README.
8. **Iterasi 8 — Pengujian lini produk dan demo**: pengujian end-to-end terhadap P1 dan P3 pada URL publik, verifikasi perbedaan fitur pada kedua link, pembaruan matriks keterlacakan dengan nomor issue/commit/tes aktual, penyelesaian README dan deskripsi repositori GitHub, serta pemeriksaan akhir kelengkapan dokumen SRS dalam bentuk PDF.

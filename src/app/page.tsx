import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getSession } from '@/lib/auth-guard';
import { loadProductConfig } from '@/lib/config';
import type { FeatureKey } from '@/lib/features';
import { prisma } from '@/lib/prisma';
import { fmtDate, rupiah, statusLabel } from '@/lib/format';
import { Badge } from '@/components/ui';
import {
  BerandaIcon,
  BukuIcon,
  CariIcon,
  CheckIcon,
  ClockIcon,
  DendaIcon,
  KatalogIcon,
  LaporanIcon,
  LogoIcon,
  PeminjamanIcon,
  PengembalianIcon,
  PerpanjanganIcon,
  ReservasiIcon,
  RiwayatIcon,
} from '@/components/icons';

export const instant = false;

function firstName(fullName?: string | null): string {
  if (!fullName) return 'Pengguna';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Pengguna';
  if (/^(dr|drs|drg|dra|ir|prof|h|hj)\.?$/i.test(parts[0]) && parts.length > 1) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function derivedItemStatus(item: {
  status: string;
  jatuhTempo: Date;
  pengembalian?: { id: number } | null;
}): { code: string; label: string } {
  if (item.status === 'KEMBALI' || item.pengembalian) return { code: 'KEMBALI', label: 'Selesai' };
  if (
    (item.status === 'DIPINJAM' || item.status === 'DIPERPANJANG') &&
    item.jatuhTempo.getTime() < Date.now()
  ) {
    return { code: 'TERLAMBAT', label: 'Terlambat' };
  }
  return { code: item.status, label: statusLabel(item.status) };
}

const COVER_STYLES = [
  'from-[#1D6FD8] to-[#0B4EA2]',
  'from-[#0EA5A4] to-[#0F766E]',
  'from-[#F59E0B] to-[#D97706]',
  'from-[#8B5CF6] to-[#6D28D9]',
];

export default function HomePage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-gradient-to-b from-[#F4F9FF] to-[#DFF1FD]" />}
    >
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const session = await getSession();
  const config = loadProductConfig();
  const features = config.features;

  if (!session?.user) {
    return <LandingPublic features={features} />;
  }

  if (session.user.role === 'PUSTAKAWAN') {
    return <DasborPustakawan nama={session.user.name} features={features} />;
  }

  return (
    <BerandaAnggota
      userId={session.user.id}
      nama={session.user.name}
      role={session.user.role}
      features={features}
    />
  );
}

async function LandingPublic({ features }: { features: Record<FeatureKey, boolean> }) {
  const [totalEksemplar, totalJudul, anggotaAktif, bukuList] = await Promise.all([
    prisma.eksemplar.count(),
    prisma.buku.count(),
    prisma.anggota.count({ where: { status: 'AKTIF' } }),
    prisma.buku.findMany({
      take: 4,
      orderBy: [{ id: 'asc' }],
      select: {
        id: true,
        judul: true,
        pengarang: { select: { nama: true }, take: 2 },
        eksemplar: { select: { status: true } },
      },
    }),
  ]);

  const layanan: string[] = [];
  if (features.katalogBukuEksemplar) layanan.push('cari katalog', 'periksa ketersediaan eksemplar');
  if (features.reservasi) layanan.push('lakukan reservasi');
  if (features.perpanjangan) layanan.push('perpanjang pinjaman');
  if (features.peminjaman) layanan.push('catat peminjaman secara digital');
  const pilihan = layanan.slice(0, 4);
  if (pilihan.length === 0) pilihan.push('kelola sirkulasi perpustakaan');

  const daftarLayanan =
    pilihan.length > 2
      ? `${pilihan.slice(0, -1).join(', ')}, dan ${pilihan[pilihan.length - 1]}`
      : pilihan.join(' dan ');
  const subteks = `Sistem peminjaman digital untuk Mahasiswa, Dosen, dan Pustakawan. ${daftarLayanan.charAt(0).toUpperCase()}${daftarLayanan.slice(1)} dalam satu platform.`;

  const kartuFitur: { key: FeatureKey; judul: string; desc: string; icon: (p: { className?: string }) => React.ReactElement }[] = [
    {
      key: 'katalogBukuEksemplar',
      judul: 'Katalog Buku & Eksemplar',
      desc: 'Telusuri judul, pengarang, ISBN, dan status ketersediaan tiap eksemplar fisik.',
      icon: KatalogIcon,
    },
    {
      key: 'peminjaman',
      judul: 'Sirkulasi Peminjaman',
      desc: 'Pencatatan peminjaman cepat dengan penghitungan jatuh tempo otomatis.',
      icon: PeminjamanIcon,
    },
    {
      key: 'pengembalian',
      judul: 'Pengembalian & Denda',
      desc: 'Pencatatan kembali buku disertai perhitungan keterlambatan dan denda.',
      icon: PengembalianIcon,
    },
    {
      key: 'perpanjangan',
      judul: 'Perpanjangan Pinjaman',
      desc: 'Perpanjang masa pinjam secara daring selama memenuhi batas ketentuan.',
      icon: PerpanjanganIcon,
    },
    {
      key: 'reservasi',
      judul: 'Reservasi Buku',
      desc: 'Ajukan antrean reservasi untuk buku yang sedang dipinjam oleh anggota lain.',
      icon: ReservasiIcon,
    },
    {
      key: 'laporan',
      judul: 'Laporan Sirkulasi',
      desc: 'Rekap transaksi peminjaman, pengembalian, dan denda dalam rentang periode.',
      icon: LaporanIcon,
    },
  ];

  const fiturAktifTampil = kartuFitur.filter((f) => features[f.key]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-gradient-to-b from-[#F4F9FF] via-[#EAF4FE] to-[#D9EEFD]">
      <header className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between rounded-2xl border border-white bg-white/95 px-6 py-4 shadow-sm shadow-sky-900/5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0868CE] text-white shadow-md shadow-sky-600/20">
              <LogoIcon className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xl font-extrabold leading-tight tracking-tight text-slate-900">
                KampusLib
              </p>
              <p className="text-xs font-medium text-slate-500">Perpustakaan Universitas</p>
            </div>
          </div>
          <Link href="/login" className="btn-primary px-6 py-2.5">
            Masuk
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pt-16">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/85 px-4 py-1.5 text-xs font-semibold text-[#0868CE] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#0868CE]" />
            Sistem Peminjaman Buku Perpustakaan Universitas
          </span>

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.14] tracking-tight text-slate-900 sm:text-[44px]">
            Peminjaman Buku Perpustakaan
            <span className="mt-1 block text-[26px] font-bold text-slate-700 sm:text-[30px]">
              Lebih Mudah &amp; Terpadu dengan
            </span>
            <span className="mt-1 block text-5xl text-[#0868CE] sm:text-[56px]">KampusLib</span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-600">{subteks}</p>

          <form action="/katalog" method="get" className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                <CariIcon className="h-5 w-5" />
              </span>
              <input
                type="search"
                name="q"
                placeholder="Cari judul buku, pengarang, atau ISBN..."
                aria-label="Cari buku"
                className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#0868CE] focus:ring-4 focus:ring-sky-100"
              />
            </div>
            <button type="submit" className="btn-primary px-6 py-3.5 text-sm">
              Temukan Buku
            </button>
          </form>

          <div className="mt-10 grid max-w-lg grid-cols-3 divide-x divide-sky-200/80">
            <div className="pr-4">
              <p className="text-3xl font-extrabold text-slate-900">{totalEksemplar}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Koleksi Buku</p>
              <p className="text-[11px] text-slate-400">{totalJudul} judul terdaftar</p>
            </div>
            <div className="px-4">
              <p className="text-3xl font-extrabold text-slate-900">{anggotaAktif}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Anggota Aktif</p>
              <p className="text-[11px] text-slate-400">Mahasiswa &amp; Dosen</p>
            </div>
            <div className="pl-4">
              <p className="text-3xl font-extrabold text-slate-900">24/7</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Cek Ketersediaan</p>
              <p className="text-[11px] text-slate-400">Akses daring kapan saja</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative mx-auto max-w-lg">
            <div className="absolute -left-6 -top-6 h-24 w-24 rounded-3xl bg-sky-200/60 blur-sm" />
            <div className="absolute -bottom-6 -right-4 h-32 w-32 rounded-full bg-blue-300/40 blur-md" />

            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0868CE] via-[#0B63CE] to-[#084C9E] p-6 shadow-2xl shadow-sky-700/25 sm:p-8">
              <div className="flex items-center justify-between text-white">
                <div>
                  <p className="text-xs font-medium text-sky-100">Katalog Digital Perpustakaan</p>
                  <p className="mt-0.5 text-lg font-bold">Koleksi Pilihan Kampus</p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur">
                  <BukuIcon className="h-6 w-6" />
                </span>
              </div>

              <div className="mt-6 space-y-3.5">
                {bukuList.length === 0 ? (
                  <div className="rounded-2xl bg-white/95 p-5 text-sm text-slate-500">
                    Koleksi buku sedang disiapkan oleh pustakawan.
                  </div>
                ) : (
                  bukuList.map((b, idx) => {
                    const tersedia = b.eksemplar.filter((e) => e.status === 'TERSEDIA').length;
                    const total = b.eksemplar.length;
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center gap-4 rounded-2xl bg-white p-4 shadow-md shadow-sky-950/10 ${idx % 2 === 1 ? 'sm:ml-6' : 'sm:mr-6'}`}
                      >
                        <div
                          className={`flex h-16 w-12 shrink-0 flex-col justify-between rounded-lg bg-gradient-to-br p-2 text-white shadow ${COVER_STYLES[idx % COVER_STYLES.length]}`}
                        >
                          <span className="h-1 w-5 rounded bg-white/70" />
                          <span className="text-[8px] font-bold leading-tight">BUKU</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800">{b.judul}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {b.pengarang.map((p) => p.nama).join(', ') || 'Pengarang tidak tercantum'}
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            {tersedia > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                <CheckIcon className="h-3 w-3" />
                                Tersedia
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                                <ClockIcon className="h-3 w-3" />
                                Dipinjam
                              </span>
                            )}
                            <span className="text-[11px] text-slate-400">
                              {tersedia}/{total} eksemplar
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/12 px-4 py-3 text-xs text-sky-50 ring-1 ring-white/20">
                <span className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4" />
                  Data ketersediaan diperbarui langsung dari database
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/80 bg-white/80 p-7 shadow-sm backdrop-blur sm:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0868CE]">Layanan Terpadu</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Satu sistem untuk seluruh kebutuhan sirkulasi perpustakaan
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Dirancang untuk mendukung layanan anggota mahasiswa, dosen, dan staf pustakawan secara efisien.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {fiturAktifTampil.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.key}
                  className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-[#0868CE]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-800">{f.judul}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="bg-gradient-to-r from-[#0B5EC4] via-[#0868CE] to-[#0A55B0] py-6 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-xs sm:flex-row">
          <div className="flex items-center gap-2 font-semibold">
            <LogoIcon className="h-4 w-4" />
            KampusLib — Sistem Peminjaman Buku Perpustakaan Universitas
          </div>
          <Link href="/login" className="font-medium text-sky-100 hover:text-white">
            Masuk ke Akun Anda →
          </Link>
        </div>
      </footer>
    </div>
  );
}

async function DasborPustakawan({
  nama,
  features,
}: {
  nama?: string | null;
  features: Record<FeatureKey, boolean>;
}) {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const dayOfWeek = now.getDay();
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const startWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetToMonday, 0, 0, 0, 0);
  const endWeek = new Date(startWeek.getFullYear(), startWeek.getMonth(), startWeek.getDate() + 5, 0, 0, 0, 0);

  const [
    aktifItems,
    reservasiMenunggu,
    pengembalianHariIni,
    dendaBelumLunas,
    totalItemPeminjaman,
    aktivitasTerbaru,
    itemMingguIni,
    totalJudul,
    totalEksemplar,
  ] = await Promise.all([
    prisma.itemPeminjaman.findMany({
      where: { status: { in: ['DIPINJAM', 'DIPERPANJANG'] } },
      select: { eksemplar: { select: { bukuId: true } } },
    }),
    features.reservasi
      ? prisma.reservasi.count({ where: { status: 'MENUNGGU' } })
      : Promise.resolve(null),
    prisma.pengembalian.count({
      where: { tanggalKembali: { gte: startToday, lte: endToday } },
    }),
    prisma.denda.aggregate({
      _sum: { nominal: true },
      _count: { _all: true },
      where: { status: 'BELUM_LUNAS' },
    }),
    prisma.itemPeminjaman.count(),
    prisma.itemPeminjaman.findMany({
      take: 5,
      orderBy: [{ peminjaman: { tanggalPinjam: 'desc' } }, { id: 'desc' }],
      include: {
        peminjaman: {
          select: {
            tanggalPinjam: true,
            anggota: { select: { nama: true, kategori: true } },
          },
        },
        eksemplar: { select: { buku: { select: { judul: true } } } },
        pengembalian: { select: { id: true } },
      },
    }),
    prisma.itemPeminjaman.findMany({
      where: { peminjaman: { tanggalPinjam: { gte: startWeek, lt: endWeek } } },
      select: { peminjaman: { select: { tanggalPinjam: true } } },
    }),
    prisma.buku.count(),
    prisma.eksemplar.count(),
  ]);

  const judulAktifUnik = new Set(aktifItems.map((i) => i.eksemplar.bukuId)).size;
  const dendaTotal = dendaBelumLunas._sum.nominal ?? 0;
  const dendaCount = dendaBelumLunas._count._all;

  // Grafik Senin–Jumat pekan berjalan
  const hariList: { label: string; fullLabel: string; key: string; value: number }[] = [];
  const NAMA_HARI_PENUH = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
  for (let i = 0; i < 5; i += 1) {
    const d = new Date(startWeek.getFullYear(), startWeek.getMonth(), startWeek.getDate() + i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const value = itemMingguIni.filter((it) => {
      const t = new Date(it.peminjaman.tanggalPinjam);
      return `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}` === key;
    }).length;
    hariList.push({ label: NAMA_HARI_PENUH[i], fullLabel: NAMA_HARI_PENUH[i], key, value });
  }
  const maxBar = Math.max(1, ...hariList.map((h) => h.value));
  const totalMingguIni = hariList.reduce((s, h) => s + h.value, 0);

  let reservasiTeratas: { bukuId: number; judul: string; jumlah: number }[] = [];
  if (features.reservasi) {
    const grouped = await prisma.reservasi.groupBy({
      by: ['bukuId'],
      where: { status: 'MENUNGGU' },
      _count: { bukuId: true },
      orderBy: { _count: { bukuId: 'desc' } },
      take: 4,
    });
    if (grouped.length > 0) {
      const bukuRows = await prisma.buku.findMany({
        where: { id: { in: grouped.map((g) => g.bukuId) } },
        select: { id: true, judul: true },
      });
      const mapJudul = new Map(bukuRows.map((b) => [b.id, b.judul]));
      reservasiTeratas = grouped.map((g) => ({
        bukuId: g.bukuId,
        judul: mapJudul.get(g.bukuId) ?? `Buku #${g.bukuId}`,
        jumlah: g._count.bukuId,
      }));
    }
  }

  const quickActions = [
    features.peminjaman
      ? { href: '/peminjaman', label: '+ Catat Peminjaman', primary: true }
      : null,
    features.pengembalian
      ? { href: '/pengembalian', label: 'Pengembalian', primary: false }
      : null,
    features.katalogBukuEksemplar
      ? { href: '/katalog', label: 'Tambah Buku', primary: false }
      : null,
    features.manajemenAnggota
      ? { href: '/anggota', label: 'Registrasi Anggota', primary: false }
      : null,
  ].filter((a): a is { href: string; label: string; primary: boolean } => a !== null);

  const lihatSemuaHref = features.riwayatPeminjaman ? '/riwayat' : '/peminjaman';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
            Selamat Datang Kembali, {firstName(nama)}!
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Sistem Peminjaman Perpustakaan Universitas - KampusLib
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2.5">
          {quickActions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className={a.primary ? 'btn-primary' : 'btn-outline'}
            >
              {a.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<PeminjamanIcon className="h-6 w-6" />}
          iconBg="bg-sky-50 text-[#0868CE]"
          label="Peminjaman Aktif"
          value={String(aktifItems.length)}
          unit="Buku"
          sub={`Dari ${judulAktifUnik} judul berbeda`}
        />
        {reservasiMenunggu !== null ? (
          <StatCard
            icon={<ReservasiIcon className="h-6 w-6" />}
            iconBg="bg-amber-50 text-amber-600"
            label="Reservasi Menunggu"
            value={String(reservasiMenunggu)}
            unit="Judul"
            sub="Antrean reservasi belum diproses"
          />
        ) : (
          <StatCard
            icon={<KatalogIcon className="h-6 w-6" />}
            iconBg="bg-amber-50 text-amber-600"
            label="Koleksi Katalog"
            value={String(totalJudul)}
            unit="Judul"
            sub={`${totalEksemplar} eksemplar terdaftar`}
          />
        )}
        <StatCard
          icon={<PengembalianIcon className="h-6 w-6" />}
          iconBg="bg-emerald-50 text-emerald-600"
          label="Pengembalian Hari Ini"
          value={String(pengembalianHariIni)}
          unit="Eksemplar"
          sub="Buku dikembalikan pada hari ini"
        />
        <StatCard
          icon={<DendaIcon className="h-6 w-6" />}
          iconBg="bg-red-50 text-red-600"
          label="Denda Belum Lunas"
          value={rupiah(dendaTotal)}
          sub={`${dendaCount} Transaksi`}
          valueClass="text-xl sm:text-2xl"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Aktivitas Peminjaman Terkini</h2>
              <p className="mt-0.5 text-xs text-slate-500">Transaksi peminjaman buku terbaru di perpustakaan</p>
            </div>
            <Link href={lihatSemuaHref} className="text-xs font-semibold text-[#0868CE] hover:underline">
              Lihat Semua
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Anggota</th>
                  <th>Judul Buku</th>
                  <th>Tanggal Pinjam</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {aktivitasTerbaru.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Belum ada transaksi peminjaman tercatat.
                    </td>
                  </tr>
                ) : (
                  aktivitasTerbaru.map((item) => {
                    const st = derivedItemStatus(item);
                    return (
                      <tr key={item.id}>
                        <td>
                          <p className="font-semibold text-slate-800">{item.peminjaman.anggota.nama}</p>
                          <p className="text-[11px] text-slate-400">{statusLabel(item.peminjaman.anggota.kategori)}</p>
                        </td>
                        <td className="max-w-[220px] truncate font-medium text-slate-700" title={item.eksemplar.buku.judul}>
                          {item.eksemplar.buku.judul}
                        </td>
                        <td className="whitespace-nowrap">{fmtDate(item.peminjaman.tanggalPinjam)}</td>
                        <td className="whitespace-nowrap">{fmtDate(item.jatuhTempo)}</td>
                        <td>
                          <Badge status={st.code} label={st.label} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
            <span>
              Menampilkan <strong className="text-slate-700">{aktivitasTerbaru.length === 0 ? 0 : 1}–{aktivitasTerbaru.length}</strong> dari{' '}
              <strong className="text-slate-700">{totalItemPeminjaman}</strong> entri
            </span>
            <Link href={lihatSemuaHref} className="font-semibold text-[#0868CE] hover:underline">
              Lihat Semua →
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Grafik Peminjaman Mingguan</h2>
                <p className="mt-0.5 text-xs text-slate-500">Jumlah item dipinjam Senin–Jumat pekan ini</p>
              </div>
              <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-[#0868CE]">
                {totalMingguIni} item
              </span>
            </div>
            <div className="mt-6 flex h-40 items-end justify-between gap-2 border-b border-slate-200 pb-0">
              {hariList.map((h) => {
                const pct = h.value === 0 ? 4 : Math.max(14, Math.round((h.value / maxBar) * 100));
                return (
                  <div key={h.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-600">{h.value}</span>
                    <div
                      title={`${h.fullLabel}: ${h.value} item`}
                      className={`w-full max-w-[28px] rounded-t-md transition-all ${h.value > 0 ? 'bg-[#0868CE]' : 'bg-sky-100'}`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between gap-2 text-center text-[11px] font-medium text-slate-500">
              {hariList.map((h) => (
                <span key={h.key} className="flex-1" title={h.fullLabel}>
                  {h.label}
                </span>
              ))}
            </div>
          </div>

          {features.reservasi ? (
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Reservasi Buku Teratas</h2>
                <Link href="/reservasi" className="text-xs font-semibold text-[#0868CE] hover:underline">
                  Kelola
                </Link>
              </div>
              {reservasiTeratas.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                  Tidak ada antrean reservasi yang sedang menunggu saat ini.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {reservasiTeratas.map((r, i) => (
                    <li key={r.bukuId} className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-xs font-bold text-[#0868CE]">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{r.judul}</p>
                        <p className="text-[11px] text-slate-400">Antrean reservasi aktif</p>
                      </div>
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                        {r.jumlah} antrean
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

async function BerandaAnggota({
  userId,
  nama,
  role,
  features,
}: {
  userId: number;
  nama?: string | null;
  role: string;
  features: Record<FeatureKey, boolean>;
}) {
  const userRecord = await prisma.user.findUnique({
    where: { id: userId },
    select: { anggotaId: true },
  });
  const anggotaId = userRecord?.anggotaId ?? -1;

  const [anggota, aktifItems, reservasiMenunggu, dendaAgg, eksemplarTersedia] = await Promise.all([
    prisma.anggota.findUnique({
      where: { id: anggotaId },
      include: { aturanPeminjaman: true, mahasiswa: true, dosen: true },
    }),
    prisma.itemPeminjaman.findMany({
      where: {
        status: { in: ['DIPINJAM', 'DIPERPANJANG'] },
        peminjaman: { anggotaId },
      },
      orderBy: { jatuhTempo: 'asc' },
      include: {
        eksemplar: { include: { buku: { select: { judul: true } } } },
        peminjaman: { select: { tanggalPinjam: true } },
      },
    }),
    features.reservasi
      ? prisma.reservasi.count({ where: { anggotaId, status: 'MENUNGGU' } })
      : Promise.resolve(null),
    prisma.denda.aggregate({
      _sum: { nominal: true },
      where: { status: 'BELUM_LUNAS', itemPeminjaman: { peminjaman: { anggotaId } } },
    }),
    prisma.eksemplar.count({ where: { status: 'TERSEDIA' } }),
  ]);

  const identitas = anggota?.mahasiswa?.nim ?? anggota?.dosen?.nidn ?? '-';

  const links = [
    features.katalogBukuEksemplar
      ? { href: '/katalog', label: 'Cari Katalog Buku', desc: 'Lihat koleksi buku dan ketersediaan eksemplar', icon: KatalogIcon }
      : null,
    features.perpanjangan
      ? { href: '/perpanjangan', label: 'Perpanjangan Pinjaman', desc: 'Ajukan perpanjangan masa pinjam buku Anda', icon: PerpanjanganIcon }
      : null,
    features.reservasi
      ? { href: '/reservasi', label: 'Reservasi Buku', desc: 'Lihat dan ajukan reservasi buku yang sedang dipinjam', icon: ReservasiIcon }
      : null,
    features.riwayatPeminjaman
      ? { href: '/riwayat', label: 'Riwayat Peminjaman', desc: 'Telusuri riwayat peminjaman Anda', icon: RiwayatIcon }
      : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
          Selamat Datang, {firstName(nama)}!
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Portal Anggota {role === 'DOSEN' ? 'Dosen' : 'Mahasiswa'} — KampusLib
          {identitas !== '-' ? ` · Identitas: ${identitas}` : ''}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<PeminjamanIcon className="h-6 w-6" />}
          iconBg="bg-sky-50 text-[#0868CE]"
          label="Pinjaman Aktif"
          value={String(aktifItems.length)}
          sub={
            anggota
              ? `Maksimal ${anggota.aturanPeminjaman.maxBuku} buku per anggota`
              : 'Buku sedang dipinjam'
          }
        />
        {reservasiMenunggu !== null ? (
          <StatCard
            icon={<ReservasiIcon className="h-6 w-6" />}
            iconBg="bg-amber-50 text-amber-600"
            label="Reservasi Menunggu"
            value={String(reservasiMenunggu)}
            sub="Antrean reservasi milik Anda"
          />
        ) : (
          <StatCard
            icon={<BerandaIcon className="h-6 w-6" />}
            iconBg="bg-amber-50 text-amber-600"
            label="Buku Tersedia"
            value={String(eksemplarTersedia)}
            sub="Eksemplar siap dipinjam"
          />
        )}
        <StatCard
          icon={<DendaIcon className="h-6 w-6" />}
          iconBg="bg-red-50 text-red-600"
          label="Denda Belum Lunas"
          value={rupiah(dendaAgg._sum.nominal ?? 0)}
          sub="Segera selesaikan di meja pustakawan"
          valueClass="text-xl sm:text-2xl"
        />
        <StatCard
          icon={<BukuIcon className="h-6 w-6" />}
          iconBg="bg-emerald-50 text-emerald-600"
          label="Buku Tersedia"
          value={String(eksemplarTersedia)}
          sub="Eksemplar siap dipinjam di perpustakaan"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">Pinjaman Aktif Saya</h2>
            <p className="mt-0.5 text-xs text-slate-500">Daftar buku yang sedang Anda pinjam beserta jatuh temponya</p>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Judul Buku</th>
                  <th>Kode Eksemplar</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {aktifItems.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                      Saat ini Anda tidak memiliki pinjaman buku aktif.
                    </td>
                  </tr>
                ) : (
                  aktifItems.map((it) => {
                    const st = derivedItemStatus(it);
                    return (
                      <tr key={it.id}>
                        <td className="font-semibold text-slate-800">{it.eksemplar.buku.judul}</td>
                        <td className="font-mono text-xs">{it.eksemplarId}</td>
                        <td className="whitespace-nowrap">{fmtDate(it.jatuhTempo)}</td>
                        <td>
                          <Badge status={st.code} label={st.label} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="px-1 text-sm font-bold text-slate-700">Akses Cepat Layanan</h2>
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <Link
                key={l.href}
                href={l.href}
                className="card flex items-center gap-3.5 p-4 transition hover:border-sky-300 hover:shadow-md"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0868CE]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{l.label}</p>
                  <p className="text-xs text-slate-500">{l.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  iconBg,
  label,
  value,
  unit,
  sub,
  valueClass = '',
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  unit?: string;
  sub: string;
  valueClass?: string;
}) {
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className={`mt-1 font-extrabold tracking-tight text-slate-900 ${valueClass || 'text-2xl'}`}>
          {value}
          {unit ? <span className="ml-1.5 text-sm font-semibold text-slate-500">{unit}</span> : null}
        </p>
        <p className="mt-1 truncate text-[11px] text-slate-400" title={sub}>
          {sub}
        </p>
      </div>
    </div>
  );
}

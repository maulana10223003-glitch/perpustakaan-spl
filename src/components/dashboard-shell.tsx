'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import type { FeatureKey } from '@/lib/features';
import type { RoleName } from '@/types/domain';
import { initials } from '@/lib/format';
import {
  AnggotaIcon,
  BerandaIcon,
  BukuIcon,
  DendaIcon,
  KeluarIcon,
  KatalogIcon,
  KalenderIcon,
  LaporanIcon,
  LogoIcon,
  PeminjamanIcon,
  PengembalianIcon,
  PerpanjanganIcon,
  ReservasiIcon,
  RiwayatIcon,
  CariIcon,
} from './icons';

type IconComp = (props: { className?: string }) => React.ReactElement;

type MenuItem = {
  key: string;
  href: string;
  label: string;
  icon: IconComp;
};

const ROLE_LABEL: Record<RoleName, string> = {
  PUSTAKAWAN: 'Pustakawan',
  MAHASISWA: 'Mahasiswa',
  DOSEN: 'Dosen',
};

export function DashboardShell({
  userName,
  userRole,
  todayLabel,
  features,
  children,
}: {
  userName: string;
  userRole: RoleName;
  todayLabel: string;
  features: Record<FeatureKey, boolean>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [globalQuery, setGlobalQuery] = useState('');

  if (pathname === '/login') {
    return <>{children}</>;
  }

  const menus: MenuItem[] = [{ key: '/', href: '/', label: 'Beranda', icon: BerandaIcon }];

  if (userRole === 'PUSTAKAWAN') {
    if (features.manajemenAnggota) {
      menus.push({ key: '/anggota', href: '/anggota', label: 'Manajemen Anggota', icon: AnggotaIcon });
    }
    if (features.katalogBukuEksemplar) {
      menus.push({
        key: '/katalog',
        href: '/katalog',
        label: 'Katalog Buku & Eksemplar',
        icon: KatalogIcon,
      });
    }
    if (features.peminjaman) {
      menus.push({
        key: '/peminjaman',
        href: '/peminjaman',
        label: 'Transaksi Peminjaman',
        icon: PeminjamanIcon,
      });
    }
    if (features.pengembalian) {
      menus.push({
        key: '/pengembalian',
        href: '/pengembalian',
        label: 'Pengembalian Buku',
        icon: PengembalianIcon,
      });
    }
    if (features.pengelolaanDenda) {
      menus.push({
        key: '/pengembalian#denda',
        href: '/pengembalian#denda',
        label: 'Pengelolaan Denda',
        icon: DendaIcon,
      });
    }
    if (features.perpanjangan) {
      menus.push({
        key: '/perpanjangan',
        href: '/perpanjangan',
        label: 'Perpanjangan Pinjaman',
        icon: PerpanjanganIcon,
      });
    }
    if (features.reservasi) {
      menus.push({
        key: '/reservasi',
        href: '/reservasi',
        label: 'Reservasi Buku',
        icon: ReservasiIcon,
      });
    }
    if (features.riwayatPeminjaman) {
      menus.push({
        key: '/riwayat',
        href: '/riwayat',
        label: 'Riwayat Peminjaman',
        icon: RiwayatIcon,
      });
    }
    if (features.laporan) {
      menus.push({
        key: '/laporan',
        href: '/laporan',
        label: 'Laporan Peminjaman',
        icon: LaporanIcon,
      });
    }
  } else {
    if (features.katalogBukuEksemplar) {
      menus.push({
        key: '/katalog',
        href: '/katalog',
        label: 'Katalog Buku',
        icon: BukuIcon,
      });
    }
    if (features.perpanjangan) {
      menus.push({
        key: '/perpanjangan',
        href: '/perpanjangan',
        label: 'Perpanjangan Pinjaman',
        icon: PerpanjanganIcon,
      });
    }
    if (features.reservasi) {
      menus.push({
        key: '/reservasi',
        href: '/reservasi',
        label: 'Reservasi Buku',
        icon: ReservasiIcon,
      });
    }
    if (features.riwayatPeminjaman) {
      menus.push({
        key: '/riwayat',
        href: '/riwayat',
        label: 'Riwayat Peminjaman',
        icon: RiwayatIcon,
      });
    }
  }

  function isActive(m: MenuItem) {
    const base = m.href.split('#')[0];
    if (base === '/') return pathname === '/';
    if (m.href.includes('#')) return false;
    return pathname === base || pathname.startsWith(`${base}/`);
  }

  function onGlobalSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = globalQuery.trim();
    router.push(q ? `/katalog?q=${encodeURIComponent(q)}` : '/katalog');
  }

  return (
    <div className="min-h-screen bg-[#F7FBFE]">
      <aside className="no-print fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center gap-2.5 px-6 pb-5 pt-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0868CE] text-white shadow-sm shadow-sky-600/20">
            <LogoIcon className="h-6 w-6" />
          </span>
          <div>
            <p className="text-lg font-extrabold leading-tight tracking-tight text-slate-900">
              KampusLib
            </p>
            <p className="text-[11px] font-medium text-slate-400">Perpustakaan Universitas</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3.5 pb-4">
          {menus.map((m) => {
            const Icon = m.icon;
            const active = isActive(m);
            return (
              <Link
                key={m.key}
                href={m.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition ${
                  active
                    ? 'bg-[#D3E2ED] font-semibold text-[#0B4EA2]'
                    : 'text-slate-600 hover:bg-sky-50/70 hover:text-slate-900'
                }`}
              >
                <span className={active ? 'text-[#0868CE]' : 'text-slate-400'}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{m.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-[#0868CE]">
              {initials(userName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">{userName}</p>
              <p className="text-[11px] text-slate-500">{ROLE_LABEL[userRole]}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut({ callbackUrl: '/login' })}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <KeluarIcon className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col pl-64 print:pl-0">
        <header className="no-print sticky top-0 z-20 flex h-[72px] items-center justify-between gap-6 border-b border-slate-200 bg-white/95 px-8 backdrop-blur">
          <form onSubmit={onGlobalSearch} className="relative w-full max-w-md" role="search">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
              <CariIcon className="h-4 w-4" />
            </span>
            <input
              type="search"
              name="q"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Cari transaksi, buku, atau anggota..."
              aria-label="Pencarian global"
              className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0868CE] focus:bg-white"
            />
          </form>

          <div className="flex items-center gap-5">
            <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 lg:flex">
              <KalenderIcon className="h-4 w-4 text-slate-400" />
              <span>{todayLabel}</span>
            </div>
            <div className="hidden h-7 w-px bg-slate-200 lg:block" />
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-800">
                  {ROLE_LABEL[userRole]} - {userName}
                </p>
                <p className="text-[11px] text-slate-400">{ROLE_LABEL[userRole]}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0868CE] text-xs font-bold text-white">
                {initials(userName)}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-8 py-6 print:px-0 print:py-0">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}

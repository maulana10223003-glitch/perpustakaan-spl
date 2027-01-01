'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import type { Role } from '@prisma/client';
import type { FeatureKey } from '@/lib/features';

export type NavItem = {
  href: string;
  label: string;
  feature: FeatureKey | null;
  roles: Role[];
};

type PublicConfig = {
  productName: string;
  features: Record<string, boolean>;
};

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppNav({ config }: { config: PublicConfig }) {
  const pathname = usePathname();
  if (pathname === '/login') return null;
  const { data: session, status } = useSession();
  const role = session?.user?.role;

  const items: NavItem[] = [
    { href: '/', label: 'Dasbor', feature: null, roles: ['PUSTAKAWAN', 'MAHASISWA', 'DOSEN'] },
    { href: '/anggota', label: 'Anggota', feature: 'manajemenAnggota', roles: ['PUSTAKAWAN'] },
    { href: '/katalog', label: 'Katalog Buku', feature: 'katalogBukuEksemplar', roles: ['PUSTAKAWAN', 'MAHASISWA', 'DOSEN'] },
    { href: '/peminjaman', label: 'Peminjaman', feature: 'peminjaman', roles: ['PUSTAKAWAN'] },
    { href: '/pengembalian', label: 'Pengembalian & Denda', feature: 'pengembalian', roles: ['PUSTAKAWAN'] },
    { href: '/perpanjangan', label: 'Perpanjangan', feature: 'perpanjangan', roles: ['PUSTAKAWAN', 'MAHASISWA', 'DOSEN'] },
    { href: '/reservasi', label: 'Reservasi', feature: 'reservasi', roles: ['PUSTAKAWAN', 'MAHASISWA', 'DOSEN'] },
    { href: '/riwayat', label: 'Riwayat Peminjaman', feature: 'riwayatPeminjaman', roles: ['PUSTAKAWAN', 'MAHASISWA', 'DOSEN'] },
    { href: '/notifikasi', label: 'Notifikasi', feature: 'notifikasiInApp', roles: ['MAHASISWA', 'DOSEN'] },
    { href: '/laporan', label: 'Laporan', feature: 'laporan', roles: ['PUSTAKAWAN'] },
  ];

  const visible = items.filter((item) => {
    if (item.feature && !config.features[item.feature]) return false;
    if (!role) return item.href === '/';
    return item.roles.includes(role);
  });

  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-white md:w-60 md:border-b-0 md:border-r">
      <div className="px-4 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Produk Aktif</p>
        <p className="mt-1 text-sm font-medium text-slate-900">{config.productName}</p>
      </div>
      <nav aria-label="Navigasi utama" className="px-2 pb-3">
        {status === 'loading' ? (
          <p className="px-2 py-2 text-sm text-slate-500">Memuat menu...</p>
        ) : (
          <ul className="space-y-0.5">
            {visible.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={
                      active
                        ? 'block rounded-md bg-sky-50 px-3 py-2 text-sm font-medium text-sky-800'
                        : 'block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100'
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {!role && status !== 'loading' ? (
          <p className="mt-3 px-2 text-xs text-slate-500">Masuk untuk melihat menu sesuai peran.</p>
        ) : null}
      </nav>
    </aside>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthNav } from '@/components/auth-nav';
import { AppShell } from '@/components/app-shell';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'KampusLib — SPL Peminjaman Buku Perpustakaan Universitas',
  description: 'Lini produk perangkat lunak perpustakaan dengan konfigurasi fitur.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Providers>
          <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
              <Link href="/" className="flex items-center gap-2">
                <span className="text-base font-bold text-sky-800">KampusLib</span>
                <span className="hidden text-sm text-slate-500 sm:inline">
                  Perpustakaan Universitas
                </span>
              </Link>
              <AuthNav />
            </div>
          </header>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}

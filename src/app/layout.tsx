import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'KampusLib — SPL Peminjaman Buku Perpustakaan Universitas',
  description: 'Lini produk perangkat lunak perpustakaan dengan konfigurasi fitur.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LibLine — Sistem Perpustakaan Perguruan Tinggi',
  description: 'Lini produk perangkat lunak perpustakaan dengan konfigurasi fitur.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}

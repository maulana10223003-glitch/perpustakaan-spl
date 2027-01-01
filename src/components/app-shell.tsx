import { Suspense } from 'react';
import { connection } from 'next/server';
import { loadProductConfig } from '@/lib/config';
import { AppNav } from './app-nav';

async function NavFromConfig() {
  await connection();
  const config = loadProductConfig();
  // Config dibaca server-side (sumber sama dengan GET /api/config) untuk FR-CFG-02.
  return (
    <AppNav
      config={{
        productName: config.product,
        features: config.features,
      }}
    />
  );
}

function NavFallback() {
  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-white md:w-60 md:border-b-0 md:border-r">
      <div className="px-4 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Produk Aktif</p>
        <p className="mt-1 text-sm text-slate-400">Memuat konfigurasi...</p>
      </div>
    </aside>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-57px)] max-w-6xl flex-col md:flex-row">
      <Suspense fallback={<NavFallback />}>
        <NavFromConfig />
      </Suspense>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

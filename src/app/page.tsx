import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { getActiveFeatures, loadProductConfig } from '@/lib/config';
import { CORE_FEATURES, CROSS_TREE_CONSTRAINTS, FEATURE_LABELS, VARIABLE_FEATURES } from '@/lib/features';

export default function Home() {
  return (
    <main className="px-6 py-8">
      <Suspense fallback={<p className="text-slate-600">Memuat konfigurasi produk...</p>}>
        <ProductOverview />
      </Suspense>
    </main>
  );
}

async function ProductOverview() {
  await connection();
  const config = loadProductConfig();
  const active = new Set(getActiveFeatures(config));

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-sm font-medium uppercase tracking-wide text-sky-700">
          Dasbor — KampusLib
        </p>
        <h1 className="mt-2 text-3xl font-bold">{config.product}</h1>
        <p className="mt-2 text-slate-600">
          Konfigurasi aktif:{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">{config.environment}</code> · Sumber:{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">config/{config.environment}.json</code>
        </p>
        <p className="mt-3 text-sm text-slate-600">
          Menu di samping menyesuaikan fitur aktif dan peran sesi (FR-CFG-02). Data produk ini diambil dari konfigurasi yang sama dengan <code>GET /api/config</code>.
        </p>
      </header>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Fitur Inti</h2>
        <div className="flex flex-wrap gap-2">
          {CORE_FEATURES.map((key) => (
            <span key={key} className="rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-900">
              {FEATURE_LABELS[key]}
            </span>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Fitur Variabel</h2>
        <div className="flex flex-wrap gap-2">
          {VARIABLE_FEATURES.map((key) => (
            <span
              key={key}
              className={
                active.has(key)
                  ? 'rounded-full bg-sky-100 px-3 py-1 text-sm text-sky-900'
                  : 'rounded-full bg-slate-200 px-3 py-1 text-sm text-slate-500 line-through'
              }
            >
              {FEATURE_LABELS[key]} — {active.has(key) ? 'Aktif' : 'Nonaktif'}
            </span>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Batasan Lintas-Pohon</h2>
        <ul className="space-y-1 text-sm text-slate-700">
          {CROSS_TREE_CONSTRAINTS.map((c) => (
            <li key={c.id}>
              <strong>{c.id}</strong>: {c.rule} (<code>{c.formula}</code>)
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-lg font-semibold">Akses Cepat</h2>
        <p className="mb-3 text-sm text-slate-600">Masuk untuk membuka halaman sesuai peran Anda.</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/login" className="rounded-md bg-sky-700 px-3 py-2 font-medium text-white hover:bg-sky-800">Masuk</Link>
          <Link href="/katalog" className="rounded-md border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-100">Katalog Buku</Link>
        </div>
      </section>
    </div>
  );
}

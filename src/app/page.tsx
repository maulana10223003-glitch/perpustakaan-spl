import { Suspense } from 'react';
import { connection } from 'next/server';
import { getActiveFeatures, loadProductConfig } from '@/lib/config';
import {
  CORE_FEATURES,
  CROSS_TREE_CONSTRAINTS,
  FEATURE_LABELS,
  VARIABLE_FEATURES,
} from '@/lib/features';

// Konfigurasi dibaca saat request (PRODUCT_CONFIG), bukan dibekukan saat build.
export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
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
    <>
      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-sm font-medium uppercase tracking-wide text-sky-700">
          KampusLib · SPL Peminjaman Buku Perpustakaan Universitas
        </p>
        <h1 className="mt-2 text-3xl font-bold">{config.product}</h1>
        <p className="mt-2 text-slate-600">
          Konfigurasi aktif:{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">{config.environment}</code> · Sumber:{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">
            config/{config.environment}.json
          </code>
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
              {FEATURE_LABELS[key]} · {active.has(key) ? 'Aktif' : 'Nonaktif'}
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

      <section>
        <h2 className="mb-3 text-lg font-semibold">Endpoints</h2>
        <ul className="space-y-1 text-sm">
          <li>
            <code>GET /api/config</code> — daftar fitur aktif untuk UI
          </li>
          <li>
            <code>GET/POST /api/auth/[...nextauth]</code> — login kredensial
          </li>
        </ul>
      </section>
    </>
  );
}

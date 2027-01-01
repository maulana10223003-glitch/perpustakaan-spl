"use client";

import { useState } from "react";

type LaporanData = {
  periode: { dari: string; sampai: string };
  ringkasan: {
    totalPeminjaman: number;
    totalPengembalian: number;
    totalDenda: number;
    jumlahDenda: number;
    totalDendaLunas: number;
    jumlahDendaLunas: number;
    totalKeterlambatan: number;
  };
  topBuku: Array<{
    eksemplarId: string;
    jumlahPeminjaman: number;
    buku: { id: number; judul: string; isbn: string } | null;
  }>;
};

type ApiError = { error?: string; message?: string };

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try { return JSON.parse(text) as T; } catch { return { message: text } as T; }
}

function rupiah(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function defaultFrom() {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().slice(0, 10);
}

export function LaporanClient() {
  const [dari, setDari] = useState(defaultFrom);
  const [sampai, setSampai] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const params = new URLSearchParams({ dari, sampai });
      const res = await fetch(`/api/laporan?${params.toString()}`, { cache: "no-store" });
      const json = await readJson<{ data?: LaporanData } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat laporan.");
      setData(json.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Filter Periode</h2>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={load}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="dari">Dari</label>
            <input id="dari" type="date" value={dari} onChange={(e) => setDari(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="sampai">Sampai</label>
            <input id="sampai" type="date" value={sampai} onChange={(e) => setSampai(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>
          <button type="submit" disabled={loading}
            className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60">
            {loading ? "Memuat..." : "Tampilkan Laporan"}
          </button>
        </form>
        {error ? <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      </section>

      {data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Peminjaman</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.ringkasan.totalPeminjaman}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Pengembalian</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.ringkasan.totalPengembalian}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Denda</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{rupiah(data.ringkasan.totalDenda)}</p>
              <p className="mt-1 text-xs text-slate-500">{data.ringkasan.jumlahDenda} catatan denda</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Denda Lunas</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">{rupiah(data.ringkasan.totalDendaLunas)}</p>
              <p className="mt-1 text-xs text-slate-500">Keterlambatan: {data.ringkasan.totalKeterlambatan} kasus</p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Buku Paling Sering Dipinjam</h2>
            <p className="mt-1 text-sm text-slate-600">Periode {data.periode.dari} s.d. {data.periode.sampai}.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Eksemplar</th>
                    <th className="px-3 py-2 font-medium">Judul</th>
                    <th className="px-3 py-2 font-medium">ISBN</th>
                    <th className="px-3 py-2 font-medium">Jumlah Dipinjam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.topBuku.length === 0 ? (
                    <tr><td className="px-3 py-4 text-slate-500" colSpan={4}>Tidak ada data pada periode ini.</td></tr>
                  ) : (
                    data.topBuku.map((b) => (
                      <tr key={b.eksemplarId}>
                        <td className="px-3 py-3 font-mono text-xs">{b.eksemplarId}</td>
                        <td className="px-3 py-3">{b.buku?.judul ?? "-"}</td>
                        <td className="px-3 py-3">{b.buku?.isbn ?? "-"}</td>
                        <td className="px-3 py-3">{b.jumlahPeminjaman}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <p className="text-sm text-slate-500">Pilih periode lalu klik &quot;Tampilkan Laporan&quot;.</p>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

type Role = "PUSTAKAWAN" | "MAHASISWA" | "DOSEN";
type Riwayat = {
  id: number;
  tanggalPinjam: string;
  anggota?: { id: number; nama: string; kategori: string };
  itemPeminjaman: Array<{
    id: number;
    status: string;
    jatuhTempo: string;
    eksemplar?: { id: string; buku?: { id: number; judul: string; isbn: string } };
    pengembalian?: { id: number; tanggalKembali: string; keterlambatanHari: number } | null;
    denda?: { id: number; nominal: number; status: string; jenis: string } | null;
    perpanjangan?: Array<{ id: number; jatuhTempoBaru: string; tanggalPerpanjangan: string }>;
  }>;
};
type ApiError = { error?: string; message?: string };

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try { return JSON.parse(text) as T; } catch { return { message: text } as T; }
}

function fmtDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(d);
}

function rupiah(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    DIPINJAM: "bg-amber-100 text-amber-800",
    DIPERPANJANG: "bg-sky-100 text-sky-800",
    DIKEMBALIKAN: "bg-emerald-100 text-emerald-800",
    KEMBALI: "bg-emerald-100 text-emerald-800",
    TERLAMBAT: "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-slate-100 text-slate-700";
}

export function RiwayatClient({ role }: { role: Role }) {
  const [items, setItems] = useState<Riwayat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/riwayat?pageSize=100", { cache: "no-store" });
      const json = await readJson<{ data?: Riwayat[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat riwayat peminjaman.");
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat riwayat peminjaman.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return (
    <div className="space-y-6">
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daftar Riwayat</h2>
            <p className="text-sm text-slate-600">Termasuk status item, tanggal jatuh tempo, pengembalian, dan denda terkait.</p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Muat ulang</button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Peminjaman</th>
                {role === "PUSTAKAWAN" ? <th className="px-3 py-2 font-medium">Anggota</th> : null}
                <th className="px-3 py-2 font-medium">Buku / Eksemplar</th>
                <th className="px-3 py-2 font-medium">Jatuh Tempo</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Pengembalian / Denda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 5}>Memuat riwayat...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 5}>Belum ada riwayat peminjaman.</td></tr>
              ) : (
                items.flatMap((p) => {
                  const rows = p.itemPeminjaman ?? [];
                  if (rows.length === 0) {
                    return [(
                      <tr key={`p-${p.id}`}>
                        <td className="px-3 py-3">#{p.id} <div className="text-xs text-slate-500">{fmtDate(p.tanggalPinjam)}</div></td>
                        {role === "PUSTAKAWAN" ? <td className="px-3 py-3">{p.anggota?.nama ?? "-"}</td> : null}
                        <td className="px-3 py-3 text-slate-500">-</td>
                        <td className="px-3 py-3 text-slate-500">-</td>
                        <td className="px-3 py-3 text-slate-500">-</td>
                        <td className="px-3 py-3 text-slate-500">-</td>
                      </tr>
                    )];
                  }
                  return rows.map((it) => (
                    <tr key={`i-${it.id}`} className="align-top">
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900">#{p.id}</div>
                        <div className="text-xs text-slate-500">{fmtDate(p.tanggalPinjam)}</div>
                      </td>
                      {role === "PUSTAKAWAN" ? (
                        <td className="px-3 py-3">
                          <div>{p.anggota?.nama ?? "-"}</div>
                          <div className="text-xs text-slate-500">{p.anggota?.kategori ?? ""}</div>
                        </td>
                      ) : null}
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900">{it.eksemplar?.buku?.judul ?? "-"}</div>
                        <div className="text-xs text-slate-500 font-mono">{it.eksemplar?.id ?? "-"}</div>
                      </td>
                      <td className="px-3 py-3">{fmtDate(it.jatuhTempo)}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(it.status)}`}>{it.status}</span>
                        {(it.perpanjangan?.length ?? 0) > 0 ? (
                          <div className="mt-1 text-xs text-slate-500">Perpanjangan: {it.perpanjangan?.length}x</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        {it.pengembalian ? (
                          <div className="text-xs text-slate-700">
                            Kembali: {fmtDate(it.pengembalian.tanggalKembali)}
                            {it.pengembalian.keterlambatanHari > 0 ? ` (telat ${it.pengembalian.keterlambatanHari} hari)` : ""}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500">Belum dikembalikan</div>
                        )}
                        {it.denda ? (
                          <div className="mt-1 text-xs">
                            <span className={`inline-flex rounded-full px-2 py-0.5 font-medium ${it.denda.status === "LUNAS" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                              Denda {rupiah(it.denda.nominal)} ({it.denda.status})
                            </span>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ));
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

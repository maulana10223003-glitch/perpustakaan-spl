"use client";

import { useEffect, useState } from "react";

type Role = "PUSTAKAWAN" | "MAHASISWA" | "DOSEN";

type Peminjaman = {
  id: number;
  tanggalPinjam: string;
  anggota: { id: number; nama: string; kategori: string };
  itemPeminjaman: Array<{
    id: number;
    status: string;
    jatuhTempo: string;
    eksemplar: { id: string; buku: { id: number; judul: string; isbn: string } };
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

export function PerpanjanganClient({ role }: { role: Role }) {
  const [items, setItems] = useState<Peminjaman[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      // Pustakawan pakai /api/peminjaman; anggota pakai /api/riwayat (endpoint riwayat memuat item aktif juga)
      const url = role === "PUSTAKAWAN" ? "/api/peminjaman?pageSize=100" : "/api/riwayat?pageSize=100";
      const res = await fetch(url, { cache: "no-store" });
      const json = await readJson<{ data?: Peminjaman[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat data peminjaman.");
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data peminjaman.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function perpanjang(itemId: number) {
    if (!confirm(`Perpanjang item peminjaman #${itemId}?`)) return;
    setBusyId(itemId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/item-peminjaman/${itemId}/perpanjang`, { method: "POST" });
      const json = await readJson<ApiError & { data?: { itemPeminjaman?: { jatuhTempo?: string } } }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memperpanjang peminjaman.");
      const jt = json.data?.itemPeminjaman?.jatuhTempo;
      setNotice(jt ? `Perpanjangan berhasil. Jatuh tempo baru: ${fmtDate(jt)}.` : "Perpanjangan berhasil.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperpanjang peminjaman.");
    } finally {
      setBusyId(null);
    }
  }

  const rows = items.flatMap((p) =>
    (p.itemPeminjaman ?? [])
      .filter((it) => it.status === "DIPINJAM" || it.status === "DIPERPANJANG")
      .map((it) => ({ peminjaman: p, item: it })),
  );

  return (
    <div className="space-y-6">
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Item Pinjaman Aktif</h2>
            <p className="text-sm text-slate-600">
              {role === "PUSTAKAWAN"
                ? "Daftar semua pinjaman aktif yang dapat diperpanjang."
                : "Daftar pinjaman aktif milik Anda yang dapat diperpanjang."}
            </p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Muat ulang</button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Item</th>
                <th className="px-3 py-2 font-medium">Buku</th>
                {role === "PUSTAKAWAN" ? <th className="px-3 py-2 font-medium">Anggota</th> : null}
                <th className="px-3 py-2 font-medium">Jatuh Tempo</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 5}>Memuat data...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 5}>Tidak ada item pinjaman aktif.</td></tr>
              ) : (
                rows.map(({ peminjaman: p, item: it }) => (
                  <tr key={it.id} className="align-top">
                    <td className="px-3 py-3">
                      <div className="font-mono text-xs">{it.eksemplar?.id}</div>
                      <div className="text-xs text-slate-500">Item #{it.id}</div>
                    </td>
                    <td className="px-3 py-3">{it.eksemplar?.buku?.judul ?? "-"}</td>
                    {role === "PUSTAKAWAN" ? (
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900">{p.anggota?.nama ?? "-"}</div>
                        <div className="text-xs text-slate-500">ID: {p.anggota?.id ?? "-"}</div>
                      </td>
                    ) : null}
                    <td className="px-3 py-3">{fmtDate(it.jatuhTempo)}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{it.status}</span>
                    </td>
                    <td className="px-3 py-3">
                      <button type="button" disabled={busyId === it.id} onClick={() => void perpanjang(it.id)}
                        className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800 disabled:opacity-60">
                        {busyId === it.id ? "Memproses..." : "Perpanjang"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Perpanjangan ditolak jika sudah melewati jatuh tempo atau melebihi batas perpanjangan aturan (FR-PRP-02).
        </p>
      </section>
    </div>
  );
}

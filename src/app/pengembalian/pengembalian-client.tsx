"use client";

import { useEffect, useMemo, useState } from "react";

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

type Denda = {
  id: number;
  jenis: "KETERLAMBATAN" | "KEHILANGAN" | "KERUSAKAN";
  nominal: number;
  status: "BELUM_LUNAS" | "LUNAS";
  tanggalDicatat: string;
  itemPeminjaman?: {
    id: number;
    peminjaman?: { id: number; anggotaId: number; anggota?: { id: number; nama: string } };
    eksemplar?: { id: string; buku?: { id: number; judul: string } };
  };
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

export function PengembalianClient() {
  const [peminjaman, setPeminjaman] = useState<Peminjaman[]>([]);
  const [denda, setDenda] = useState<Denda[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] = useState("");
  const [tanggalKembali, setTanggalKembali] = useState(() => new Date().toISOString().slice(0, 10));
  const [kondisi, setKondisi] = useState<"BAIK" | "RUSAK_RINGAN" | "RUSAK_BERAT">("BAIK");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [resP, resD] = await Promise.all([
        fetch("/api/peminjaman?pageSize=100", { cache: "no-store" }),
        fetch("/api/denda?pageSize=100", { cache: "no-store" }),
      ]);
      const jsonP = await readJson<{ data?: Peminjaman[] } & ApiError>(resP);
      const jsonD = await readJson<{ data?: Denda[] } & ApiError>(resD);
      if (!resP.ok) throw new Error(jsonP.message || "Gagal memuat data peminjaman.");
      if (!resD.ok) throw new Error(jsonD.message || "Gagal memuat data denda.");
      setPeminjaman(jsonP.data ?? []);
      setDenda(jsonD.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadAll(); }, []);

  const activeItems = useMemo(() => {
    const rows: Array<{ itemId: number; label: string; jatuhTempo: string; status: string }> = [];
    for (const p of peminjaman) {
      for (const it of p.itemPeminjaman ?? []) {
        if (it.status === "DIPINJAM" || it.status === "DIPERPANJANG") {
          rows.push({
            itemId: it.id,
            status: it.status,
            jatuhTempo: it.jatuhTempo,
            label: `#${it.id} - ${it.eksemplar?.buku?.judul ?? "-"} (${it.eksemplar?.id}) — ${p.anggota?.nama ?? "Anggota"} (JT ${fmtDate(it.jatuhTempo)})`,
          });
        }
      }
    }
    return rows.sort((a, b) => a.itemId - b.itemId);
  }, [peminjaman]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    const itemPeminjamanId = Number(selectedItemId);
    if (!Number.isInteger(itemPeminjamanId) || itemPeminjamanId <= 0) {
      setFormError("Pilih item peminjaman yang akan dikembalikan.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/pengembalian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemPeminjamanId,
          tanggalKembali: tanggalKembali || undefined,
          kondisi,
        }),
      });
      const json = await readJson<ApiError & { data?: { denda?: Denda | null; keterlambatanHari?: number } }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mencatat pengembalian.");
      const telat = json.data?.keterlambatanHari ?? 0;
      const d = json.data?.denda;
      setNotice(
        d
          ? `Pengembalian tercatat. Terlambat ${telat} hari, denda ${rupiah(d.nominal)} (${d.status}).`
          : `Pengembalian tercatat. Tidak ada denda keterlambatan.`,
      );
      setSelectedItemId("");
      await loadAll();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal mencatat pengembalian.");
    } finally {
      setSubmitting(false);
    }
  }

  async function markLunas(d: Denda) {
    if (!confirm(`Tandai denda #${d.id} (${rupiah(d.nominal)}) sebagai LUNAS?`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/denda/${d.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "LUNAS" }),
      });
      const json = await readJson<ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memperbarui status denda.");
      setNotice(`Denda #${d.id} ditandai LUNAS.`);
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status denda.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Catat Pengembalian (FR-KMB-01)</h2>
        <p className="mt-1 text-sm text-slate-600">Pilih item peminjaman aktif, isi tanggal kembali dan kondisi buku.</p>

        {formError ? <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div> : null}

        <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={submit}>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="item">Item Peminjaman Aktif *</label>
            <select id="item" value={selectedItemId} onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="">Pilih item peminjaman...</option>
              {activeItems.map((it) => (
                <option key={it.itemId} value={it.itemId}>{it.label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">Hanya item berstatus DIPINJAM/DIPERPANJANG yang ditampilkan.</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="tglKembali">Tanggal Kembali</label>
            <input id="tglKembali" type="date" value={tanggalKembali} onChange={(e) => setTanggalKembali(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="kondisi">Kondisi Buku</label>
            <select id="kondisi" value={kondisi} onChange={(e) => setKondisi(e.target.value as typeof kondisi)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="BAIK">BAIK</option>
              <option value="RUSAK_RINGAN">RUSAK_RINGAN</option>
              <option value="RUSAK_BERAT">RUSAK_BERAT</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={submitting}
              className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Menyimpan..." : "Catat Pengembalian"}
            </button>
          </div>
        </form>
      </section>

      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daftar Denda (FR-DND-01/02)</h2>
            <p className="text-sm text-slate-600">Denda keterlambatan/kerusakan/kehilangan. Pustakawan dapat menandai lunas.</p>
          </div>
          <button type="button" onClick={() => void loadAll()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Muat ulang</button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Anggota</th>
                <th className="px-3 py-2 font-medium">Buku</th>
                <th className="px-3 py-2 font-medium">Jenis</th>
                <th className="px-3 py-2 font-medium">Nominal</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Memuat data denda...</td></tr>
              ) : denda.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Belum ada denda.</td></tr>
              ) : (
                denda.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-3">{d.id}</td>
                    <td className="px-3 py-3">{d.itemPeminjaman?.peminjaman?.anggota?.nama ?? "-"}</td>
                    <td className="px-3 py-3">{d.itemPeminjaman?.eksemplar?.buku?.judul ?? "-"}</td>
                    <td className="px-3 py-3">{d.jenis}</td>
                    <td className="px-3 py-3">{rupiah(d.nominal)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${d.status === "LUNAS" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                        {d.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {d.status === "BELUM_LUNAS" ? (
                        <button type="button" onClick={() => void markLunas(d)}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">Tandai Lunas</button>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

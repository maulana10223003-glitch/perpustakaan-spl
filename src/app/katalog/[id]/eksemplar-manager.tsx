"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Kondisi = "BAIK" | "RUSAK_RINGAN" | "RUSAK_BERAT";
type StatusEks = "TERSEDIA" | "DIPINJAM" | "DIPESAN" | "RUSAK" | "HILANG";

type Eksemplar = {
  id: string;
  lokasiRak: string | null;
  kondisi: Kondisi;
  status: StatusEks;
};

type ApiError = { error?: string; message?: string };

function badge(status: string) {
  const map: Record<string, string> = {
    TERSEDIA: "bg-emerald-100 text-emerald-800",
    DIPINJAM: "bg-amber-100 text-amber-800",
    DIPESAN: "bg-sky-100 text-sky-800",
    RUSAK: "bg-red-100 text-red-800",
    HILANG: "bg-slate-200 text-slate-700",
    BAIK: "bg-emerald-100 text-emerald-800",
    RUSAK_RINGAN: "bg-amber-100 text-amber-800",
    RUSAK_BERAT: "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-slate-100 text-slate-700";
}

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return { message: text } as T;
  }
}

export function EksemplarManager({
  bukuId,
  initialItems,
}: {
  bukuId: number;
  initialItems: Eksemplar[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<Eksemplar[]>(initialItems);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // add form
  const [kode, setKode] = useState("");
  const [lokasiRak, setLokasiRak] = useState("");
  const [kondisi, setKondisi] = useState<Kondisi>("BAIK");
  const [status, setStatus] = useState<StatusEks>("TERSEDIA");
  const [adding, setAdding] = useState(false);

  // edit state per row
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLokasi, setEditLokasi] = useState("");
  const [editKondisi, setEditKondisi] = useState<Kondisi>("BAIK");
  const [editStatus, setEditStatus] = useState<StatusEks>("TERSEDIA");
  const [savingId, setSavingId] = useState<string | null>(null);

  function startEdit(item: Eksemplar) {
    setEditingId(item.id);
    setEditLokasi(item.lokasiRak ?? "");
    setEditKondisi(item.kondisi);
    setEditStatus(item.status);
    setError(null);
    setNotice(null);
  }

  async function addEksemplar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setAdding(true);
    try {
      const payload: Record<string, unknown> = {
        bukuId,
        lokasiRak: lokasiRak.trim() ? lokasiRak.trim() : null,
        kondisi,
        status,
      };
      if (kode.trim()) payload.id = kode.trim();
      const res = await fetch("/api/eksemplar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson<ApiError & { data?: Eksemplar }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal menambah eksemplar.");
      if (json.data) setItems((prev) => [...prev, json.data as Eksemplar]);
      setKode("");
      setLokasiRak("");
      setKondisi("BAIK");
      setStatus("TERSEDIA");
      setNotice("Eksemplar berhasil ditambahkan.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah eksemplar.");
    } finally {
      setAdding(false);
    }
  }

  async function saveEdit(id: string) {
    setError(null);
    setNotice(null);
    setSavingId(id);
    try {
      const res = await fetch(`/api/eksemplar/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lokasiRak: editLokasi.trim() ? editLokasi.trim() : null,
          kondisi: editKondisi,
          status: editStatus,
        }),
      });
      const json = await readJson<ApiError & { data?: Eksemplar }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memperbarui eksemplar.");
      if (json.data) {
        const d = json.data as Eksemplar;
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...d } : it)));
      }
      setEditingId(null);
      setNotice("Eksemplar berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui eksemplar.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <form className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-5" onSubmit={addEksemplar}>
        <div className="md:col-span-5">
          <p className="text-sm font-medium text-slate-900">Tambah Eksemplar (FR-KTG-02)</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="kodeEks">Kode (opsional)</label>
          <input id="kodeEks" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. EKS-001"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="lokasi">Lokasi Rak</label>
          <input id="lokasi" value={lokasiRak} onChange={(e) => setLokasiRak(e.target.value)} placeholder="Rak A-1"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="kondisi">Kondisi</label>
          <select id="kondisi" value={kondisi} onChange={(e) => setKondisi(e.target.value as Kondisi)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
            <option value="BAIK">BAIK</option>
            <option value="RUSAK_RINGAN">RUSAK_RINGAN</option>
            <option value="RUSAK_BERAT">RUSAK_BERAT</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700" htmlFor="statusEks">Status</label>
          <select id="statusEks" value={status} onChange={(e) => setStatus(e.target.value as StatusEks)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
            <option value="TERSEDIA">TERSEDIA</option>
            <option value="DIPESAN">DIPESAN</option>
            <option value="RUSAK">RUSAK</option>
            <option value="HILANG">HILANG</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" disabled={adding}
            className="w-full rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60">
            {adding ? "Menambah..." : "Tambah"}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-3 py-2 font-medium">Kode Eksemplar</th>
              <th className="px-3 py-2 font-medium">Lokasi Rak</th>
              <th className="px-3 py-2 font-medium">Kondisi</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td className="px-3 py-4 text-slate-500" colSpan={5}>Belum ada eksemplar.</td></tr>
            ) : (
              items.map((e) => {
                const editing = editingId === e.id;
                return (
                  <tr key={e.id} className="align-top">
                    <td className="px-3 py-3 font-mono text-xs">{e.id}</td>
                    <td className="px-3 py-3">
                      {editing ? (
                        <input value={editLokasi} onChange={(ev) => setEditLokasi(ev.target.value)}
                          className="w-full rounded-md border border-slate-300 px-2 py-1 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
                      ) : (e.lokasiRak ?? "-")}
                    </td>
                    <td className="px-3 py-3">
                      {editing ? (
                        <select value={editKondisi} onChange={(ev) => setEditKondisi(ev.target.value as Kondisi)}
                          className="rounded-md border border-slate-300 px-2 py-1 text-sm">
                          <option value="BAIK">BAIK</option>
                          <option value="RUSAK_RINGAN">RUSAK_RINGAN</option>
                          <option value="RUSAK_BERAT">RUSAK_BERAT</option>
                        </select>
                      ) : (
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge(e.kondisi)}`}>{e.kondisi}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {editing ? (
                        <select value={editStatus} onChange={(ev) => setEditStatus(ev.target.value as StatusEks)}
                          className="rounded-md border border-slate-300 px-2 py-1 text-sm">
                          <option value="TERSEDIA">TERSEDIA</option>
                          <option value="DIPINJAM">DIPINJAM</option>
                          <option value="DIPESAN">DIPESAN</option>
                          <option value="RUSAK">RUSAK</option>
                          <option value="HILANG">HILANG</option>
                        </select>
                      ) : (
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge(e.status)}`}>{e.status}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {editing ? (
                        <div className="flex gap-2">
                          <button type="button" disabled={savingId === e.id} onClick={() => void saveEdit(e.id)}
                            className="rounded-md bg-sky-700 px-2 py-1 text-xs font-medium text-white hover:bg-sky-800 disabled:opacity-60">
                            {savingId === e.id ? "Simpan..." : "Simpan"}
                          </button>
                          <button type="button" onClick={() => setEditingId(null)}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">Batal</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => startEdit(e)}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">Ubah</button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

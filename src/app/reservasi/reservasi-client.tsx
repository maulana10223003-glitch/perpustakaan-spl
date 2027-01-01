"use client";

import { useEffect, useState } from "react";

type Role = "PUSTAKAWAN" | "MAHASISWA" | "DOSEN";
type Reservasi = {
  id: number;
  status: "MENUNGGU" | "SIAP_DIAMBIL" | "DIBATALKAN" | "SELESAI";
  tanggalAjuan: string;
  anggota?: { id: number; nama: string; kategori: string };
  buku?: { id: number; judul: string; isbn: string };
};
type Buku = { id: number; judul: string; isbn: string; jumlahTersedia?: number; jumlahEksemplar?: number };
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

function badge(status: string) {
  const map: Record<string, string> = {
    MENUNGGU: "bg-amber-100 text-amber-800",
    SIAP_DIAMBIL: "bg-sky-100 text-sky-800",
    DIBATALKAN: "bg-slate-200 text-slate-700",
    SELESAI: "bg-emerald-100 text-emerald-800",
  };
  return map[status] ?? "bg-slate-100 text-slate-700";
}

export function ReservasiClient({ role }: { role: Role }) {
  const [items, setItems] = useState<Reservasi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [qBuku, setQBuku] = useState("");
  const [bukuResults, setBukuResults] = useState<Buku[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reservasi?pageSize=100", { cache: "no-store" });
      const json = await readJson<{ data?: Reservasi[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat reservasi.");
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat reservasi.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function searchBuku() {
    setFormError(null);
    try {
      const params = new URLSearchParams();
      if (qBuku.trim()) params.set("q", qBuku.trim());
      const res = await fetch(`/api/buku?${params.toString()}`, { cache: "no-store" });
      const json = await readJson<{ data?: Buku[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mencari buku.");
      setBukuResults(json.data ?? []);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal mencari buku.");
    }
  }

  async function ajukan(bukuId: number) {
    setSubmitting(true);
    setFormError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/reservasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bukuId }),
      });
      const json = await readJson<ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mengajukan reservasi.");
      setNotice("Reservasi berhasil diajukan.");
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal mengajukan reservasi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(id: number, status: Reservasi["status"]) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/reservasi/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await readJson<ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memperbarui status reservasi.");
      setNotice(`Status reservasi #${id} diperbarui menjadi ${status}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memperbarui status reservasi.");
    }
  }

  const canReserve = role === "MAHASISWA" || role === "DOSEN";

  return (
    <div className="space-y-6">
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      {canReserve ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Ajukan Reservasi (FR-RSV-01)</h2>
          <p className="mt-1 text-sm text-slate-600">Reservasi hanya dapat diajukan jika semua eksemplar buku sedang tidak tersedia.</p>
          {formError ? <div role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div> : null}
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input value={qBuku} onChange={(e) => setQBuku(e.target.value)} placeholder="Cari judul/ISBN buku..."
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void searchBuku(); } }}
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
            <button type="button" onClick={() => void searchBuku()}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">Cari Buku</button>
          </div>
          {bukuResults.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Judul</th>
                    <th className="px-3 py-2 font-medium">ISBN</th>
                    <th className="px-3 py-2 font-medium">Tersedia</th>
                    <th className="px-3 py-2 font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bukuResults.map((b) => {
                    const tersedia = (b.jumlahTersedia ?? 0) > 0;
                    return (
                      <tr key={b.id}>
                        <td className="px-3 py-2">{b.judul}</td>
                        <td className="px-3 py-2">{b.isbn}</td>
                        <td className="px-3 py-2">{b.jumlahTersedia ?? 0} / {b.jumlahEksemplar ?? 0}</td>
                        <td className="px-3 py-2">
                          <button type="button" disabled={tersedia || submitting} onClick={() => void ajukan(b.id)}
                            className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                            title={tersedia ? "Buku masih tersedia, tidak bisa direservasi" : "Ajukan reservasi"}>
                            {tersedia ? "Masih Tersedia" : "Ajukan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{role === "PUSTAKAWAN" ? "Daftar Reservasi (FR-RSV-02)" : "Reservasi Saya"}</h2>
            <p className="text-sm text-slate-600">{role === "PUSTAKAWAN" ? "Kelola status reservasi anggota." : "Status reservasi yang Anda ajukan."}</p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Muat ulang</button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Buku</th>
                {role === "PUSTAKAWAN" ? <th className="px-3 py-2 font-medium">Anggota</th> : null}
                <th className="px-3 py-2 font-medium">Tanggal Ajuan</th>
                <th className="px-3 py-2 font-medium">Status</th>
                {role === "PUSTAKAWAN" ? <th className="px-3 py-2 font-medium">Ubah Status</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 4}>Memuat data...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={role === "PUSTAKAWAN" ? 6 : 4}>Belum ada reservasi.</td></tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-3">{r.id}</td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">{r.buku?.judul ?? "-"}</div>
                      <div className="text-xs text-slate-500">{r.buku?.isbn ?? ""}</div>
                    </td>
                    {role === "PUSTAKAWAN" ? <td className="px-3 py-3">{r.anggota?.nama ?? "-"} <span className="text-xs text-slate-500">(#{r.anggota?.id})</span></td> : null}
                    <td className="px-3 py-3">{fmtDate(r.tanggalAjuan)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge(r.status)}`}>{r.status}</span>
                    </td>
                    {role === "PUSTAKAWAN" ? (
                      <td className="px-3 py-3">
                        <select defaultValue={r.status} onChange={(e) => void updateStatus(r.id, e.target.value as Reservasi["status"])}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs">
                          <option value="MENUNGGU">MENUNGGU</option>
                          <option value="SIAP_DIAMBIL">SIAP_DIAMBIL</option>
                          <option value="DIBATALKAN">DIBATALKAN</option>
                          <option value="SELESAI">SELESAI</option>
                        </select>
                      </td>
                    ) : null}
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

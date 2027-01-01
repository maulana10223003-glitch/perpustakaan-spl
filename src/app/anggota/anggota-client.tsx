"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Kategori = "MAHASISWA" | "DOSEN";
type StatusAnggota = "AKTIF" | "NONAKTIF" | "BLOKIR";

type Aturan = {
  id: number;
  kategori: Kategori;
  maxBuku: number;
  lamaPinjamHari: number;
  maxPerpanjangan: number;
  tarifDendaPerHari: number;
};

type Anggota = {
  id: number;
  nama: string;
  kategori: Kategori;
  email: string | null;
  status: StatusAnggota;
  aturanPeminjamanId: number;
  aturanPeminjaman?: Aturan;
  mahasiswa?: { nim: string } | null;
  dosen?: { nidn: string } | null;
  identitas?: string | null;
  jumlahPinjamanAktif?: number;
};

type ApiError = { error?: string; message?: string; details?: unknown };

type FormState = {
  nama: string;
  kategori: Kategori;
  email: string;
  status: StatusAnggota;
  aturanPeminjamanId: string;
  nim: string;
  nidn: string;
};

const emptyForm = (defaultAturanId?: number): FormState => ({
  nama: "",
  kategori: "MAHASISWA",
  email: "",
  status: "AKTIF",
  aturanPeminjamanId: defaultAturanId ? String(defaultAturanId) : "",
  nim: "",
  nidn: "",
});

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function statusBadge(status: StatusAnggota) {
  const map: Record<StatusAnggota, string> = {
    AKTIF: "bg-emerald-100 text-emerald-800",
    NONAKTIF: "bg-slate-200 text-slate-700",
    BLOKIR: "bg-red-100 text-red-800",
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

export function AnggotaClient({ aturan }: { aturan: Aturan[] }) {
  const [items, setItems] = useState<Anggota[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterKategori, setFilterKategori] = useState("");

  const [mode, setMode] = useState<"create" | "edit">("create");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(aturan.find((a) => a.kategori === "MAHASISWA")?.id));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const aturanForKategori = useMemo(
    () => aturan.filter((a) => a.kategori === form.kategori),
    [aturan, form.kategori],
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (filterStatus) params.set("status", filterStatus);
      if (filterKategori) params.set("kategori", filterKategori);
      const res = await fetch(`/api/anggota?${params.toString()}`, { cache: "no-store" });
      const json = await readJson<{ data?: Anggota[] } & ApiError>(res);
      if (!res.ok) {
        throw new Error(json.message || "Gagal memuat daftar anggota.");
      }
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat daftar anggota.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    const defaultId = aturan.find((a) => a.kategori === "MAHASISWA")?.id;
    setMode("create");
    setEditingId(null);
    setForm(emptyForm(defaultId));
    setFormError(null);
  }

  function startEdit(item: Anggota) {
    setMode("edit");
    setEditingId(item.id);
    setForm({
      nama: item.nama,
      kategori: item.kategori,
      email: item.email ?? "",
      status: item.status,
      aturanPeminjamanId: String(item.aturanPeminjamanId),
      nim: item.mahasiswa?.nim ?? "",
      nidn: item.dosen?.nidn ?? "",
    });
    setFormError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onKategoriChange(kategori: Kategori) {
    const defaultId = aturan.find((a) => a.kategori === kategori)?.id;
    setForm((prev) => ({
      ...prev,
      kategori,
      aturanPeminjamanId: defaultId ? String(defaultId) : "",
      nim: kategori === "MAHASISWA" ? prev.nim : "",
      nidn: kategori === "DOSEN" ? prev.nidn : "",
    }));
  }

  async function submitForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const aturanId = Number(form.aturanPeminjamanId);
    if (!Number.isInteger(aturanId) || aturanId <= 0) {
      setFormError("Pilih aturan peminjaman yang sesuai kategori anggota.");
      return;
    }
    if (form.kategori === "MAHASISWA" && !form.nim.trim()) {
      setFormError("NIM wajib diisi untuk anggota mahasiswa.");
      return;
    }
    if (form.kategori === "DOSEN" && !form.nidn.trim()) {
      setFormError("NIDN wajib diisi untuk anggota dosen.");
      return;
    }

    setSubmitting(true);
    try {
      const isEdit = mode === "edit" && editingId !== null;
      const payload: Record<string, unknown> = {
        nama: form.nama.trim(),
        email: form.email.trim() ? form.email.trim() : null,
        status: form.status,
        aturanPeminjamanId: aturanId,
      };

      if (!isEdit) {
        payload.kategori = form.kategori;
        if (form.kategori === "MAHASISWA") payload.nim = form.nim.trim();
        if (form.kategori === "DOSEN") payload.nidn = form.nidn.trim();
      } else {
        if (form.kategori === "MAHASISWA") payload.nim = form.nim.trim();
        if (form.kategori === "DOSEN") payload.nidn = form.nidn.trim();
      }

      const res = await fetch(isEdit ? `/api/anggota/${editingId}` : "/api/anggota", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson<ApiError & { data?: Anggota }>(res);
      if (!res.ok) {
        throw new Error(json.message || "Gagal menyimpan data anggota.");
      }

      setNotice(isEdit ? "Data anggota berhasil diperbarui." : "Anggota baru berhasil didaftarkan.");
      resetForm();
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal menyimpan data anggota.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(item: Anggota) {
    const next: StatusAnggota = item.status === "AKTIF" ? "NONAKTIF" : "AKTIF";
    const label = next === "AKTIF" ? "mengaktifkan" : "menonaktifkan";
    if (!confirm(`Yakin ${label} anggota "${item.nama}"?`)) return;
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/anggota/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = await readJson<ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mengubah status anggota.");
      setNotice(`Status anggota "${item.nama}" berhasil diubah menjadi ${next}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah status anggota.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {mode === "edit" ? `Ubah Anggota #${editingId}` : "Tambah Anggota Baru"}
            </h2>
            <p className="text-sm text-slate-600">
              {mode === "edit"
                ? "Perbarui data/status anggota. Kategori tidak diubah lewat form ini."
                : "Daftarkan mahasiswa atau dosen sebagai anggota (FR-AGT-01)."}
            </p>
          </div>
          {mode === "edit" ? (
            <button type="button" onClick={resetForm} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
              Batal edit
            </button>
          ) : null}
        </div>

        {formError ? (
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        ) : null}

        <form className="grid gap-4 md:grid-cols-2" onSubmit={submitForm}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="nama">Nama *</label>
            <input id="nama" required value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="kategori">Kategori *</label>
            <select id="kategori" value={form.kategori} disabled={mode === "edit"} onChange={(e) => onKategoriChange(e.target.value as Kategori)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500 disabled:bg-slate-100">
              <option value="MAHASISWA">Mahasiswa</option>
              <option value="DOSEN">Dosen</option>
            </select>
            {mode === "edit" ? <p className="mt-1 text-xs text-slate-500">Kategori tidak dapat diubah.</p> : null}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="identitas">
              {form.kategori === "MAHASISWA" ? "NIM *" : "NIDN *"}
            </label>
            <input id="identitas" required value={form.kategori === "MAHASISWA" ? form.nim : form.nidn}
              onChange={(e) => setForm({ ...form, [form.kategori === "MAHASISWA" ? "nim" : "nidn"]: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500"
              placeholder={form.kategori === "MAHASISWA" ? "Nomor Induk Mahasiswa" : "Nomor Induk Dosen Nasional"} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">Email (opsional)</label>
            <input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500"
              placeholder="nama@contoh.ac.id" />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="status">Status</label>
            <select id="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StatusAnggota })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="AKTIF">AKTIF</option>
              <option value="NONAKTIF">NONAKTIF</option>
              {mode === "edit" ? <option value="BLOKIR">BLOKIR</option> : null}
            </select>
            {mode !== "edit" ? (
              <p className="mt-1 text-xs text-slate-500">Status BLOKIR dapat dipilih saat ubah data.</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="aturan">Aturan Peminjaman *</label>
            <select id="aturan" value={form.aturanPeminjamanId} onChange={(e) => setForm({ ...form, aturanPeminjamanId: e.target.value })}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="">Pilih aturan...</option>
              {aturanForKategori.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.kategori} — maks {a.maxBuku} buku, {a.lamaPinjamHari} hari, denda {formatRupiah(a.tarifDendaPerHari)}/hari
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">Aturan disaring sesuai kategori anggota.</p>
          </div>

          <div className="md:col-span-2 flex items-center gap-3">
            <button type="submit" disabled={submitting}
              className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Daftarkan Anggota"}
            </button>
            {mode === "edit" ? (
              <button type="button" onClick={resetForm} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100">Batal</button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daftar Anggota</h2>
            <p className="text-sm text-slate-600">Cari berdasarkan nama/email/identitas, lalu kelola status atau buka detail.</p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
            Muat ulang
          </button>
        </div>

        <div className="mb-4 grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="q">Pencarian</label>
            <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama, email, NIM, atau NIDN"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="filterStatus">Status</label>
            <select id="filterStatus" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="">Semua</option>
              <option value="AKTIF">AKTIF</option>
              <option value="NONAKTIF">NONAKTIF</option>
              <option value="BLOKIR">BLOKIR</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="filterKategori">Kategori</label>
            <select id="filterKategori" value={filterKategori} onChange={(e) => setFilterKategori(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
              <option value="">Semua</option>
              <option value="MAHASISWA">MAHASISWA</option>
              <option value="DOSEN">DOSEN</option>
            </select>
          </div>
        </div>
        <div className="mb-4">
          <button type="button" onClick={() => void load()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
            Terapkan Filter
          </button>
        </div>

        {notice ? (
          <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>
        ) : null}
        {error ? (
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Nama</th>
                <th className="px-3 py-2 font-medium">Kategori</th>
                <th className="px-3 py-2 font-medium">Identitas</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Pinjaman Aktif</th>
                <th className="px-3 py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Memuat data anggota...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Tidak ada data anggota.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">{item.nama}</div>
                      <div className="text-xs text-slate-500">ID: {item.id}</div>
                    </td>
                    <td className="px-3 py-3">{item.kategori}</td>
                    <td className="px-3 py-3">{item.identitas ?? "-"}</td>
                    <td className="px-3 py-3">{item.email ?? "-"}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">{item.jumlahPinjamanAktif ?? 0}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/anggota/${item.id}`} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                          Detail
                        </Link>
                        <button type="button" onClick={() => startEdit(item)} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                          Ubah
                        </button>
                        <button type="button" onClick={() => void toggleStatus(item)}
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                          {item.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </div>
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

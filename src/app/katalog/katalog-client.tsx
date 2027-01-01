"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Pengarang = { id: number; nama: string };
type Buku = {
  id: number;
  isbn: string;
  judul: string;
  penerbit: string | null;
  tahun: number | null;
  jumlahEksemplar?: number;
  jumlahTersedia?: number;
  pengarang: Pengarang[];
};

type ApiError = { error?: string; message?: string };

type FormState = {
  isbn: string;
  judul: string;
  penerbit: string;
  tahun: string;
  pengarang: string; // comma-separated
};

const emptyForm: FormState = { isbn: "", judul: "", penerbit: "", tahun: "", pengarang: "" };

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return { message: text } as T;
  }
}

function pengarangLabel(list: Pengarang[]) {
  if (!list || list.length === 0) return "-";
  return list.map((p) => p.nama).join(", ");
}

export function KatalogClient({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<Buku[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [q, setQ] = useState("");

  const [mode, setMode] = useState<"create" | "edit">("create");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function load(query?: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      const qq = (query ?? q).trim();
      if (qq) params.set("q", qq);
      const res = await fetch(`/api/buku?${params.toString()}`, { cache: "no-store" });
      const json = await readJson<{ data?: Buku[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat katalog buku.");
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat katalog buku.");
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
    setMode("create");
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
  }

  function startEdit(item: Buku) {
    setMode("edit");
    setEditingId(item.id);
    setForm({
      isbn: item.isbn,
      judul: item.judul,
      penerbit: item.penerbit ?? "",
      tahun: item.tahun ? String(item.tahun) : "",
      pengarang: (item.pengarang ?? []).map((p) => p.nama).join(", "),
    });
    setFormError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const tahunNum = form.tahun.trim() ? Number(form.tahun) : undefined;
    if (tahunNum !== undefined && (!Number.isInteger(tahunNum) || tahunNum < 0 || tahunNum > 3000)) {
      setFormError("Tahun tidak valid.");
      return;
    }

    const payload: Record<string, unknown> = {
      isbn: form.isbn.trim(),
      judul: form.judul.trim(),
      penerbit: form.penerbit.trim() ? form.penerbit.trim() : null,
      tahun: tahunNum ?? null,
      pengarang: form.pengarang
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    setSubmitting(true);
    try {
      const isEdit = mode === "edit" && editingId !== null;
      const res = await fetch(isEdit ? `/api/buku/${editingId}` : "/api/buku", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson<ApiError & { data?: Buku }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal menyimpan data buku.");
      setNotice(isEdit ? "Data buku berhasil diperbarui." : "Buku baru berhasil ditambahkan.");
      resetForm();
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal menyimpan data buku.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {mode === "edit" ? `Ubah Buku #${editingId}` : "Tambah Buku"}
              </h2>
              <p className="text-sm text-slate-600">
                {mode === "edit"
                  ? "Perbarui metadata buku (FR-KTG-01)."
                  : "Tambahkan judul buku baru ke katalog (FR-KTG-01)."}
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
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="judul">Judul *</label>
              <input id="judul" required value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="isbn">ISBN *</label>
              <input id="isbn" required value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="pengarang">Pengarang</label>
              <input id="pengarang" value={form.pengarang} onChange={(e) => setForm({ ...form, pengarang: e.target.value })}
                placeholder="Pisahkan dengan koma"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
              <p className="mt-1 text-xs text-slate-500">Contoh: Nama Satu, Nama Dua</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="penerbit">Penerbit</label>
                <input id="penerbit" value={form.penerbit} onChange={(e) => setForm({ ...form, penerbit: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="tahun">Tahun</label>
                <input id="tahun" inputMode="numeric" value={form.tahun} onChange={(e) => setForm({ ...form, tahun: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
              </div>
            </div>
            <div className="md:col-span-2 flex items-center gap-3">
              <button type="submit" disabled={submitting}
                className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "Menyimpan..." : mode === "edit" ? "Simpan Perubahan" : "Tambah Buku"}
              </button>
              {mode === "edit" ? (
                <button type="button" onClick={resetForm} className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100">Batal</button>
              ) : null}
            </div>
          </form>
        </section>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daftar Buku</h2>
            <p className="text-sm text-slate-600">Cari berdasarkan judul, ISBN, penerbit, atau pengarang (FR-KTG-03).</p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
            Muat ulang
          </button>
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="q">Pencarian</label>
            <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Judul, ISBN, penerbit, atau pengarang"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void load(); } }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={() => void load()}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
              Cari
            </button>
          </div>
        </div>

        {notice ? <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
        {error ? <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Judul</th>
                <th className="px-3 py-2 font-medium">ISBN</th>
                <th className="px-3 py-2 font-medium">Pengarang</th>
                <th className="px-3 py-2 font-medium">Tahun</th>
                <th className="px-3 py-2 font-medium">Eksemplar</th>
                <th className="px-3 py-2 font-medium">Tersedia</th>
                <th className="px-3 py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Memuat katalog...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={7}>Tidak ada data buku.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">{item.judul}</div>
                      <div className="text-xs text-slate-500">{item.penerbit ?? "-"}</div>
                    </td>
                    <td className="px-3 py-3">{item.isbn}</td>
                    <td className="px-3 py-3">{pengarangLabel(item.pengarang)}</td>
                    <td className="px-3 py-3">{item.tahun ?? "-"}</td>
                    <td className="px-3 py-3">{item.jumlahEksemplar ?? 0}</td>
                    <td className="px-3 py-3">{item.jumlahTersedia ?? 0}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/katalog/${item.id}`} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                          Detail
                        </Link>
                        {canManage ? (
                          <button type="button" onClick={() => startEdit(item)} className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                            Ubah
                          </button>
                        ) : null}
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

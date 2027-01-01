"use client";

import { useEffect, useState } from "react";

type Anggota = { id: number; nama: string; kategori: string; status: string; identitas?: string | null };
type Buku = { id: number; judul: string; isbn: string; pengarang?: { nama: string }[] };
type Eksemplar = { id: string; status: string; lokasiRak: string | null; kondisi: string };
type ItemRow = { eksemplarId: string; judul: string };

type Peminjaman = {
  id: number;
  tanggalPinjam: string;
  anggota: { id: number; nama: string; kategori: string };
  pustakawan?: { id: number; nama: string } | null;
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

export function PeminjamanClient() {
  const [items, setItems] = useState<Peminjaman[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // form
  const [anggotaList, setAnggotaList] = useState<Anggota[]>([]);
  const [anggotaId, setAnggotaId] = useState("");
  const [tanggalPinjam, setTanggalPinjam] = useState(() => new Date().toISOString().slice(0, 10));
  const [qBuku, setQBuku] = useState("");
  const [bukuResults, setBukuResults] = useState<Buku[]>([]);
  const [selectedBukuId, setSelectedBukuId] = useState<number | null>(null);
  const [eksemplarList, setEksemplarList] = useState<Eksemplar[]>([]);
  const [cart, setCart] = useState<ItemRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingBuku, setLoadingBuku] = useState(false);
  const [loadingEks, setLoadingEks] = useState(false);

  async function loadPeminjaman() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/peminjaman?pageSize=50", { cache: "no-store" });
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

  async function loadAnggota() {
    try {
      const res = await fetch("/api/anggota?status=AKTIF&pageSize=100", { cache: "no-store" });
      const json = await readJson<{ data?: Anggota[] } & ApiError>(res);
      if (res.ok) setAnggotaList(json.data ?? []);
    } catch {
      // biarkan kosong; user masih bisa reload manual
    }
  }

  useEffect(() => {
    void loadPeminjaman();
    void loadAnggota();
  }, []);

  async function searchBuku() {
    setLoadingBuku(true);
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
      setBukuResults([]);
    } finally {
      setLoadingBuku(false);
    }
  }

  async function selectBuku(bukuId: number) {
    setSelectedBukuId(bukuId);
    setLoadingEks(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/buku/${bukuId}`, { cache: "no-store" });
      const json = await readJson<{ data?: { eksemplar?: Eksemplar[] } } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal memuat eksemplar.");
      setEksemplarList(json.data?.eksemplar ?? []);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal memuat eksemplar.");
      setEksemplarList([]);
    } finally {
      setLoadingEks(false);
    }
  }

  function addToCart(eks: Eksemplar, judul: string) {
    if (eks.status !== "TERSEDIA") return;
    setCart((prev) => (prev.some((p) => p.eksemplarId === eks.id) ? prev : [...prev, { eksemplarId: eks.id, judul }]));
  }

  function removeFromCart(id: string) {
    setCart((prev) => prev.filter((p) => p.eksemplarId !== id));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    const aid = Number(anggotaId);
    if (!Number.isInteger(aid) || aid <= 0) {
      setFormError("Pilih anggota peminjam.");
      return;
    }
    if (cart.length === 0) {
      setFormError("Pilih minimal satu eksemplar yang tersedia.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        anggotaId: aid,
        items: cart.map((c) => ({ eksemplarId: c.eksemplarId })),
        ...(tanggalPinjam ? { tanggalPinjam } : {}),
      };
      const res = await fetch("/api/peminjaman", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readJson<ApiError & { id?: number; message?: string }>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mencatat peminjaman.");
      setNotice(`Peminjaman berhasil dicatat (ID: ${json.id ?? "-"}).`);
      setCart([]);
      setAnggotaId("");
      setQBuku("");
      setBukuResults([]);
      setEksemplarList([]);
      setSelectedBukuId(null);
      await loadPeminjaman();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Gagal mencatat peminjaman.");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedBuku = bukuResults.find((b) => b.id === selectedBukuId);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Catat Peminjaman (FR-PJM-01)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Pilih anggota aktif, pilih satu atau lebih eksemplar berstatus TERSEDIA, lalu submit (atomik).
        </p>

        {formError ? <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div> : null}

        <form className="mt-4 space-y-4" onSubmit={submit}>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="anggota">Anggota (AKTIF) *</label>
              <select id="anggota" value={anggotaId} onChange={(e) => setAnggotaId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500">
                <option value="">Pilih anggota...</option>
                {anggotaList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama} ({a.kategori}{a.identitas ? ` - ${a.identitas}` : ""})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">Sumber: GET /api/anggota?status=AKTIF.</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="tglPinjam">Tanggal Pinjam</label>
              <input id="tglPinjam" type="date" value={tanggalPinjam} onChange={(e) => setTanggalPinjam(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
              <p className="mt-1 text-xs text-slate-500">Opsional (default hari ini, format YYYY-MM-DD).</p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 p-4">
            <p className="text-sm font-medium text-slate-900">Pilih Eksemplar Buku</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input value={qBuku} onChange={(e) => setQBuku(e.target.value)} placeholder="Cari judul/ISBN/pengarang..."
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void searchBuku(); } }}
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500" />
              <button type="button" onClick={() => void searchBuku()} disabled={loadingBuku}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
                {loadingBuku ? "Mencari..." : "Cari Buku"}
              </button>
            </div>

            {bukuResults.length > 0 ? (
              <div className="mt-3 max-h-48 overflow-auto rounded-md border border-slate-200">
                <ul className="divide-y divide-slate-100 text-sm">
                  {bukuResults.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div>
                        <div className="font-medium text-slate-900">{b.judul}</div>
                        <div className="text-xs text-slate-500">ISBN: {b.isbn}</div>
                      </div>
                      <button type="button" onClick={() => void selectBuku(b.id)}
                        className={`rounded-md border px-2 py-1 text-xs ${selectedBukuId === b.id ? "border-sky-600 bg-sky-50 text-sky-700" : "border-slate-300 hover:bg-slate-100"}`}>
                        {selectedBukuId === b.id ? "Dipilih" : "Lihat Eksemplar"}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {selectedBukuId ? (
              <div className="mt-3">
                <p className="text-xs font-medium text-slate-600">
                  Eksemplar untuk: <span className="text-slate-900">{selectedBuku?.judul ?? `Buku #${selectedBukuId}`}</span>
                </p>
                {loadingEks ? (
                  <p className="mt-2 text-sm text-slate-500">Memuat eksemplar...</p>
                ) : eksemplarList.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">Tidak ada eksemplar.</p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {eksemplarList.map((eks) => {
                      const inCart = cart.some((c) => c.eksemplarId === eks.id);
                      const tersedia = eks.status === "TERSEDIA";
                      return (
                        <button key={eks.id} type="button" disabled={!tersedia || inCart}
                          onClick={() => addToCart(eks, selectedBuku?.judul ?? `Buku #${selectedBukuId}`)}
                          className={`rounded-md border px-3 py-2 text-left text-xs ${inCart ? "border-emerald-300 bg-emerald-50 text-emerald-800" : tersedia ? "border-slate-300 hover:bg-slate-100" : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"}`}>
                          <div className="font-mono font-medium">{eks.id}</div>
                          <div>{eks.status}{eks.lokasiRak ? ` · ${eks.lokasiRak}` : ""}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-500">Hanya eksemplar berstatus TERSEDIA yang bisa dipilih.</p>
              </div>
            ) : null}
          </div>

          <div>
            <p className="text-sm font-medium text-slate-900">Item yang akan dipinjam ({cart.length})</p>
            {cart.length === 0 ? (
              <p className="mt-1 text-sm text-slate-500">Belum ada eksemplar dipilih.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
                {cart.map((c) => (
                  <li key={c.eksemplarId} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div>
                      <span className="font-mono text-xs">{c.eksemplarId}</span>
                      <span className="text-slate-500"> — {c.judul}</span>
                    </div>
                    <button type="button" onClick={() => removeFromCart(c.eksemplarId)}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">Hapus</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" disabled={submitting}
              className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60">
              {submitting ? "Menyimpan..." : "Catat Peminjaman"}
            </button>
            <span className="text-xs text-slate-500">Satu submit = satu transaksi (atomik).</span>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daftar Peminjaman</h2>
            <p className="text-sm text-slate-600">Transaksi peminjaman terbaru.</p>
          </div>
          <button type="button" onClick={() => void loadPeminjaman()} className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Muat ulang</button>
        </div>

        {notice ? <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
        {error ? <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Anggota</th>
                <th className="px-3 py-2 font-medium">Tgl Pinjam</th>
                <th className="px-3 py-2 font-medium">Item / Jatuh Tempo</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={5}>Memuat data peminjaman...</td></tr>
              ) : items.length === 0 ? (
                <tr><td className="px-3 py-4 text-slate-500" colSpan={5}>Belum ada peminjaman.</td></tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="align-top">
                    <td className="px-3 py-3">{p.id}</td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">{p.anggota?.nama ?? "-"}</div>
                      <div className="text-xs text-slate-500">ID: {p.anggota?.id ?? "-"}</div>
                    </td>
                    <td className="px-3 py-3">{fmtDate(p.tanggalPinjam)}</td>
                    <td className="px-3 py-3">
                      <ul className="space-y-1">
                        {(p.itemPeminjaman ?? []).map((it) => (
                          <li key={it.id}>
                            <span className="font-mono text-xs">{it.eksemplar?.id}</span>{" "}
                            <span className="text-slate-700">{it.eksemplar?.buku?.judul}</span>
                            <span className="text-slate-500"> — JT {fmtDate(it.jatuhTempo)}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-1">
                        {(p.itemPeminjaman ?? []).map((it) => (
                          <span key={it.id} className="inline-flex w-fit rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {it.status}
                          </span>
                        ))}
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

"use client";

import { useCallback, useEffect, useState } from "react";

type Notifikasi = {
  id: number;
  pesan: string;
  sudahDibaca: boolean;
  createdAt: string;
  kanal: string;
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
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(d);
}

export function NotifikasiClient() {
  const [items, setItems] = useState<Notifikasi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (onlyUnread) params.set("unread", "true");
      const res = await fetch(`/api/notifikasi?${params.toString()}`, { cache: "no-store" });
      const json = await readJson<{ data?: Notifikasi[] } & ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal mengambil notifikasi.");
      setItems(json.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengambil notifikasi.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [onlyUnread]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function markRead(id: number) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/notifikasi/${id}/baca`, { method: "PUT" });
      const json = await readJson<ApiError>(res);
      if (!res.ok) throw new Error(json.message || "Gagal menandai notifikasi.");
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, sudahDibaca: true } : n)));
      setNotice("Notifikasi ditandai sudah dibaca.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menandai notifikasi.");
    }
  }

  return (
    <div className="space-y-4">
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} />
              Hanya belum dibaca
            </label>
          </div>
          <button type="button" onClick={() => void load()} className="btn-outline text-xs">Terapkan Filter</button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Sedang diproses...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-500">Tidak ada notifikasi.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.sudahDibaca ? <span className="inline-block h-2 w-2 rounded-full bg-sky-600" aria-label="Belum dibaca" /> : null}
                    <p className={`text-sm ${n.sudahDibaca ? "text-slate-700" : "font-medium text-slate-900"}`}>{n.pesan}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{fmtDate(n.createdAt)} · {n.kanal}</p>
                </div>
                {!n.sudahDibaca ? (
                  <button type="button" onClick={() => void markRead(n.id)}
                    className="self-start rounded-md border border-slate-300 px-2 py-1 text-xs hover:bg-slate-100">
                    Tandai dibaca
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Sudah dibaca</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

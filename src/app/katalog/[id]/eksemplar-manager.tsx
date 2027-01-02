'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { readJson, statusLabel } from '@/lib/format';
import { AlertBox, Badge } from '@/components/ui';
import { PlusIcon } from '@/components/icons';

type Kondisi = 'BAIK' | 'RUSAK_RINGAN' | 'RUSAK_BERAT';
type StatusEks = 'TERSEDIA' | 'DIPINJAM' | 'DIPESAN' | 'RUSAK' | 'HILANG';

type Eksemplar = {
  id: string;
  lokasiRak: string | null;
  kondisi: Kondisi;
  status: StatusEks;
};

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

  const [kode, setKode] = useState('');
  const [lokasiRak, setLokasiRak] = useState('');
  const [kondisi, setKondisi] = useState<Kondisi>('BAIK');
  const [status, setStatus] = useState<StatusEks>('TERSEDIA');
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLokasi, setEditLokasi] = useState('');
  const [editKondisi, setEditKondisi] = useState<Kondisi>('BAIK');
  const [editStatus, setEditStatus] = useState<StatusEks>('TERSEDIA');
  const [savingId, setSavingId] = useState<string | null>(null);

  function startEdit(item: Eksemplar) {
    setEditingId(item.id);
    setEditLokasi(item.lokasiRak ?? '');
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
      const res = await fetch('/api/eksemplar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await readJson<{ data?: Eksemplar; message?: string }>(res);
      if (!res.ok) throw new Error(json.message || 'Gagal menambah eksemplar.');
      if (json.data) setItems((prev) => [...prev, json.data as Eksemplar]);
      setKode('');
      setLokasiRak('');
      setKondisi('BAIK');
      setStatus('TERSEDIA');
      setNotice('Eksemplar berhasil ditambahkan.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah eksemplar.');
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
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lokasiRak: editLokasi.trim() ? editLokasi.trim() : null,
          kondisi: editKondisi,
          status: editStatus,
        }),
      });
      const json = await readJson<{ data?: Eksemplar; message?: string }>(res);
      if (!res.ok) throw new Error(json.message || 'Gagal memperbarui eksemplar.');
      if (json.data) {
        const d = json.data as Eksemplar;
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...d } : it)));
      }
      setEditingId(null);
      setNotice('Eksemplar berhasil diperbarui.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui eksemplar.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {notice ? <AlertBox variant="success">{notice}</AlertBox> : null}
      {error ? <AlertBox variant="error">{error}</AlertBox> : null}

      <form
        className="grid items-end gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12"
        onSubmit={addEksemplar}
      >
        <div className="md:col-span-12">
          <p className="text-sm font-bold text-slate-800">Tambah Eksemplar Baru</p>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="kodeEks">
            Kode <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <input
            id="kodeEks"
            value={kode}
            onChange={(e) => setKode(e.target.value)}
            placeholder="Otomatis"
            className="input"
          />
        </div>
        <div className="md:col-span-3">
          <label className="label" htmlFor="lokasi">
            Lokasi Rak
          </label>
          <input
            id="lokasi"
            value={lokasiRak}
            onChange={(e) => setLokasiRak(e.target.value)}
            placeholder="Contoh: Rak A-1"
            className="input"
          />
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="kondisi">
            Kondisi
          </label>
          <select
            id="kondisi"
            value={kondisi}
            onChange={(e) => setKondisi(e.target.value as Kondisi)}
            className="input"
          >
            <option value="BAIK">Baik</option>
            <option value="RUSAK_RINGAN">Rusak Ringan</option>
            <option value="RUSAK_BERAT">Rusak Berat</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="label" htmlFor="statusEks">
            Status
          </label>
          <select
            id="statusEks"
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusEks)}
            className="input"
          >
            <option value="TERSEDIA">Tersedia</option>
            <option value="DIPESAN">Dipesan</option>
            <option value="RUSAK">Rusak</option>
            <option value="HILANG">Hilang</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <button type="submit" disabled={adding} className="btn-primary w-full">
            <PlusIcon className="h-4 w-4" />
            {adding ? 'Memproses...' : 'Tambah'}
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="tbl">
          <thead>
            <tr>
              <th>Kode Eksemplar</th>
              <th>Lokasi Rak</th>
              <th>Kondisi</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                  Belum ada eksemplar untuk buku ini.
                </td>
              </tr>
            ) : (
              items.map((e) => {
                const editing = editingId === e.id;
                return (
                  <tr key={e.id}>
                    <td className="font-mono text-xs font-semibold text-slate-700">{e.id}</td>
                    <td>
                      {editing ? (
                        <input
                          value={editLokasi}
                          onChange={(ev) => setEditLokasi(ev.target.value)}
                          aria-label={`Lokasi rak ${e.id}`}
                          className="input py-1.5 text-xs"
                        />
                      ) : (
                        <span className="text-xs">{e.lokasiRak ?? '-'}</span>
                      )}
                    </td>
                    <td>
                      {editing ? (
                        <select
                          value={editKondisi}
                          onChange={(ev) => setEditKondisi(ev.target.value as Kondisi)}
                          aria-label={`Kondisi ${e.id}`}
                          className="input py-1.5 text-xs"
                        >
                          <option value="BAIK">Baik</option>
                          <option value="RUSAK_RINGAN">Rusak Ringan</option>
                          <option value="RUSAK_BERAT">Rusak Berat</option>
                        </select>
                      ) : (
                        <Badge status={e.kondisi} />
                      )}
                    </td>
                    <td>
                      {editing ? (
                        <select
                          value={editStatus}
                          onChange={(ev) => setEditStatus(ev.target.value as StatusEks)}
                          aria-label={`Status ${e.id}`}
                          className="input py-1.5 text-xs"
                        >
                          <option value="TERSEDIA">Tersedia</option>
                          <option value="DIPINJAM">Dipinjam</option>
                          <option value="DIPESAN">Dipesan</option>
                          <option value="RUSAK">Rusak</option>
                          <option value="HILANG">Hilang</option>
                        </select>
                      ) : (
                        <Badge status={e.status} label={statusLabel(e.status)} />
                      )}
                    </td>
                    <td>
                      {editing ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingId === e.id}
                            onClick={() => void saveEdit(e.id)}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            {savingId === e.id ? 'Menyimpan...' : 'Simpan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="btn-outline px-3 py-1.5 text-xs"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(e)}
                          className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0868CE] hover:bg-sky-100"
                        >
                          Ubah
                        </button>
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

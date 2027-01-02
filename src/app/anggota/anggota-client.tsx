'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { readJson, rupiah, statusLabel } from '@/lib/format';
import type { AnggotaDto, AturanDto, Kategori } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { PlusIcon } from '@/components/icons';

const PAGE_SIZE = 5;

type ApiAnggotaRow = {
  id: number;
  nama: string;
  kategori: Kategori;
  email: string | null;
  status: string;
  identitas: string | null;
  aturanPeminjamanId: number;
  aturanPeminjaman: AturanDto;
  jumlahPinjamanAktif?: number;
};

export function AnggotaClient({
  aturan,
  initialData,
}: {
  aturan: AturanDto[];
  initialData: AnggotaDto[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<AnggotaDto[]>(initialData);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState<Kategori>('MAHASISWA');
  const [identitas, setIdentitas] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('AKTIF');
  const [aturanId, setAturanId] = useState<number>(() => {
    const found = aturan.find((a) => a.kategori === 'MAHASISWA') ?? aturan[0];
    return found ? found.id : 0;
  });

  const [qDraft, setQDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [kategoriDraft, setKategoriDraft] = useState('');
  const [applied, setApplied] = useState({ q: '', status: '', kategori: '' });

  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [filterBusy, setFilterBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [prevInitial, setPrevInitial] = useState(initialData);
  if (prevInitial !== initialData) {
    setPrevInitial(initialData);
    setRows(initialData);
  }

  function defaultAturan(kat: Kategori): number {
    const found = aturan.find((a) => a.kategori === kat) ?? aturan[0];
    return found ? found.id : 0;
  }

  const aturanKategori = useMemo(
    () => aturan.filter((a) => a.kategori === kategori),
    [aturan, kategori],
  );

  function resetForm() {
    setEditingId(null);
    setNama('');
    setKategori('MAHASISWA');
    setIdentitas('');
    setEmail('');
    setStatus('AKTIF');
    setAturanId(defaultAturan('MAHASISWA'));
  }

  function onKategoriChange(kat: Kategori) {
    setKategori(kat);
    setAturanId(defaultAturan(kat));
  }

  function startEdit(a: AnggotaDto) {
    setEditingId(a.id);
    setNama(a.nama);
    setKategori(a.kategori);
    setIdentitas(a.identitas ?? '');
    setEmail(a.email ?? '');
    setStatus(a.status);
    setAturanId(a.aturanPeminjamanId);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    try {
      if (editingId !== null) {
        const payload: Record<string, unknown> = {
          nama,
          email: email.trim() ? email.trim() : null,
          status,
          aturanPeminjamanId: Number(aturanId),
        };
        if (kategori === 'MAHASISWA' && identitas.trim()) payload.nim = identitas.trim();
        if (kategori === 'DOSEN' && identitas.trim()) payload.nidn = identitas.trim();

        const res = await fetch(`/api/anggota/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await readJson<{ data?: ApiAnggotaRow; message?: string }>(res);
        if (!res.ok || !json.data) {
          setMsg({ type: 'error', text: json.message ?? 'Gagal menyimpan perubahan anggota.' });
          return;
        }
        const prev = rows.find((r) => r.id === editingId);
        const updated: AnggotaDto = {
          ...json.data,
          jumlahPinjamanAktif: prev?.jumlahPinjamanAktif ?? 0,
        };
        setRows((prevRows) =>
          prevRows
            .map((r) => (r.id === editingId ? updated : r))
            .sort((a, b) => a.nama.localeCompare(b.nama)),
        );
        resetForm();
        setMsg({ type: 'success', text: `Data anggota ${updated.nama} berhasil diperbarui.` });
      } else {
        const payload: Record<string, unknown> = {
          nama: nama.trim(),
          kategori,
          email: email.trim() ? email.trim() : null,
          status,
          aturanPeminjamanId: Number(aturanId),
        };
        if (kategori === 'MAHASISWA') payload.nim = identitas.trim();
        if (kategori === 'DOSEN') payload.nidn = identitas.trim();

        const res = await fetch('/api/anggota', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await readJson<{ data?: ApiAnggotaRow; message?: string }>(res);
        if (!res.ok || !json.data) {
          setMsg({ type: 'error', text: json.message ?? 'Gagal mendaftarkan anggota baru.' });
          return;
        }
        const created: AnggotaDto = { ...json.data, jumlahPinjamanAktif: 0 };
        setRows((prevRows) =>
          [...prevRows.filter((r) => r.id !== created.id), created].sort((a, b) =>
            a.nama.localeCompare(b.nama),
          ),
        );
        resetForm();
        setMsg({ type: 'success', text: `Anggota ${created.nama} berhasil didaftarkan.` });
      }
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan jaringan saat memproses data anggota.' });
    } finally {
      setBusy(false);
    }
  }

  async function applyFilter(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setFilterBusy(true);
    setMsg(null);
    try {
      const params = new URLSearchParams({ page: '1', pageSize: '100' });
      if (qDraft.trim()) params.set('q', qDraft.trim());
      if (statusDraft) params.set('status', statusDraft);
      if (kategoriDraft) params.set('kategori', kategoriDraft);

      const res = await fetch(`/api/anggota?${params.toString()}`);
      const json = await readJson<{ data?: ApiAnggotaRow[]; message?: string }>(res);
      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal mengambil daftar anggota.' });
        return;
      }
      const activeItemMap = new Map(rows.map((r) => [r.id, r.jumlahPinjamanAktif]));
      setRows(
        json.data.map((r) => ({
          id: r.id,
          nama: r.nama,
          kategori: r.kategori,
          email: r.email,
          status: r.status,
          identitas: r.identitas,
          aturanPeminjamanId: r.aturanPeminjamanId,
          aturanPeminjaman: r.aturanPeminjaman,
          jumlahPinjamanAktif: activeItemMap.get(r.id) ?? r.jumlahPinjamanAktif ?? 0,
        })),
      );
      setApplied({ q: qDraft.trim(), status: statusDraft, kategori: kategoriDraft });
      setPage(1);
    } catch {
      setMsg({ type: 'error', text: 'Gagal menghubungi server untuk penyaringan anggota.' });
    } finally {
      setFilterBusy(false);
    }
  }

  function resetFilter() {
    setQDraft('');
    setStatusDraft('');
    setKategoriDraft('');
    setApplied({ q: '', status: '', kategori: '' });
    setRows(initialData);
    setPage(1);
    setMsg(null);
    router.refresh();
  }

  const filtered = useMemo(() => {
    const q = applied.q.toLowerCase();
    return rows.filter((r) => {
      if (applied.status && r.status !== applied.status) return false;
      if (applied.kategori && r.kategori !== applied.kategori) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        (r.email ? r.email.toLowerCase().includes(q) : false) ||
        (r.identitas ? r.identitas.toLowerCase().includes(q) : false)
      );
    });
  }, [rows, applied]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Anggota"
        breadcrumb="Manajemen Anggota"
        subtitle="Daftar, tambah, ubah data, dan ubah status keanggotaan mahasiswa/dosen."
      />

      {msg ? (
        <div className="no-print">
          <AlertBox variant={msg.type === 'success' ? 'success' : 'error'}>{msg.text}</AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">
            {editingId !== null ? `Ubah Data Anggota #${editingId}` : 'Tambah Anggota Baru'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {editingId !== null
              ? 'Perbarui informasi anggota, aturan peminjaman, atau status keanggotaan.'
              : 'Daftarkan mahasiswa atau dosen sebagai anggota perpustakaan'}
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-3">
            <div>
              <label htmlFor="agt-nama" className="label">
                Nama
              </label>
              <input
                id="agt-nama"
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="input"
                placeholder="Masukkan nama lengkap"
              />
            </div>

            <div>
              <label htmlFor="agt-kategori" className="label">
                Kategori
              </label>
              <select
                id="agt-kategori"
                value={kategori}
                disabled={editingId !== null}
                onChange={(e) => onKategoriChange(e.target.value as Kategori)}
                className="input disabled:bg-slate-50 disabled:text-slate-500"
              >
                <option value="MAHASISWA">Mahasiswa</option>
                <option value="DOSEN">Dosen</option>
              </select>
            </div>

            <div>
              <label htmlFor="agt-status" className="label">
                Status
              </label>
              <select
                id="agt-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input"
              >
                <option value="AKTIF">Aktif</option>
                <option value="NONAKTIF">Nonaktif</option>
                {editingId !== null ? <option value="BLOKIR">Blokir</option> : null}
              </select>
            </div>

            <div>
              <label htmlFor="agt-identitas" className="label">
                NIM / NIDN
              </label>
              <input
                id="agt-identitas"
                type="text"
                required
                value={identitas}
                onChange={(e) => setIdentitas(e.target.value)}
                className="input"
                placeholder={
                  kategori === 'MAHASISWA'
                    ? 'Nomor Induk Mahasiswa'
                    : 'Nomor Induk Dosen'
                }
              />
            </div>

            <div>
              <label htmlFor="agt-email" className="label">
                Email
              </label>
              <input
                id="agt-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="nama@student.ac.id"
              />
            </div>

            <div>
              <label htmlFor="agt-aturan" className="label">
                Aturan Peminjaman
              </label>
              <select
                id="agt-aturan"
                value={aturanId || ''}
                onChange={(e) => setAturanId(Number(e.target.value))}
                className="input"
                required
              >
                {aturanKategori.map((a) => (
                  <option key={a.id} value={a.id}>
                    {statusLabel(a.kategori)} - maks {a.maxBuku} buku, {a.lamaPinjamHari} hari, denda{' '}
                    {rupiah(a.tarifDendaPerHari)}/hari
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <button type="submit" disabled={busy || !aturanId} className="btn-primary">
              <PlusIcon className="h-4 w-4" />
              {busy
                ? 'Sedang diproses...'
                : editingId !== null
                  ? 'Simpan Perubahan'
                  : 'Daftarkan Anggota'}
            </button>
            {editingId !== null ? (
              <button type="button" onClick={resetForm} className="btn-outline">
                Batal
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Anggota</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Seluruh anggota terdaftar beserta status dan jumlah pinjaman aktifnya
          </p>
        </div>

        <form onSubmit={applyFilter} className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="flt-q" className="label">
              Pencarian
            </label>
            <input
              id="flt-q"
              type="search"
              value={qDraft}
              onChange={(e) => setQDraft(e.target.value)}
              className="input"
              placeholder="Cari nama, email, NIM atau NIDN..."
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="flt-status" className="label">
              Status
            </label>
            <select
              id="flt-status"
              value={statusDraft}
              onChange={(e) => setStatusDraft(e.target.value)}
              className="input"
            >
              <option value="">Semua Status</option>
              <option value="AKTIF">Aktif</option>
              <option value="NONAKTIF">Nonaktif</option>
              <option value="BLOKIR">Blokir</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="flt-kategori" className="label">
              Kategori
            </label>
            <select
              id="flt-kategori"
              value={kategoriDraft}
              onChange={(e) => setKategoriDraft(e.target.value)}
              className="input"
            >
              <option value="">Semua Kategori</option>
              <option value="MAHASISWA">Mahasiswa</option>
              <option value="DOSEN">Dosen</option>
            </select>
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <button type="submit" disabled={filterBusy} className="btn-primary flex-1 px-3">
              {filterBusy ? 'Memproses...' : 'Terapkan Filter'}
            </button>
            <button type="button" onClick={resetFilter} className="btn-outline px-3">
              Reset Filter
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Kategori</th>
                <th>Identitas</th>
                <th>Email</th>
                <th>Status</th>
                <th>Pinjaman Aktif</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada data anggota yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((a) => (
                  <tr key={a.id}>
                    <td className="font-semibold text-slate-800">{a.nama}</td>
                    <td>
                      <span className="inline-flex rounded-md bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700">
                        {statusLabel(a.kategori)}
                      </span>
                    </td>
                    <td className="font-mono text-xs text-slate-600">{a.identitas ?? '-'}</td>
                    <td className="text-xs text-slate-600">{a.email ?? '-'}</td>
                    <td>
                      <Badge status={a.status} />
                    </td>
                    <td className="font-semibold text-slate-700">{a.jumlahPinjamanAktif}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/anggota/${a.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Detail
                        </Link>
                        <button
                          type="button"
                          onClick={() => startEdit(a)}
                          className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-[#0868CE] hover:bg-sky-100"
                        >
                          Ubah
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="anggota"
        />
      </section>
    </div>
  );
}

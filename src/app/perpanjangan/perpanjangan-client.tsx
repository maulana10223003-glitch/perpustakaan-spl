'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addDaysIso, fmtDate, readJson, statusLabel } from '@/lib/format';
import type { Kategori } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { SearchSelect } from '@/components/search-select';
import { PerpanjanganIcon } from '@/components/icons';

const PAGE_SIZE = 5;

export type RenewalRow = {
  itemId: number;
  namaAnggota: string;
  kategori: Kategori;
  identitas: string;
  kodeEksemplar: string;
  judulBuku: string;
  tanggalPinjam: string;
  jatuhTempo: string;
  status: string;
  lamaPinjamHari: number;
  maxPerpanjangan: number;
  jumlahPerpanjangan: number;
  riwayat: { id: number; tanggalPerpanjangan: string; jatuhTempoBaru: string }[];
};

type RenewApiResponse = {
  data?: {
    itemPeminjaman: { id: number; jatuhTempo: string; status: string };
    perpanjangan: { id: number; tanggalPerpanjangan: string; jatuhTempoBaru: string };
  };
  message?: string;
};

export function PerpanjanganClient({
  initialRows,
  isPustakawan,
}: {
  initialRows: RenewalRow[];
  isPustakawan: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<RenewalRow[]>(initialRows);
  const [selectedStr, setSelectedStr] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const activeRows = useMemo(
    () => rows.filter((r) => r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG'),
    [rows],
  );

  const selected = useMemo(
    () => activeRows.find((r) => String(r.itemId) === selectedStr) ?? null,
    [activeRows, selectedStr],
  );

  const activeOptions = useMemo(
    () =>
      activeRows.map((r) => ({
        value: String(r.itemId),
        label: `${r.identitas} - ${r.namaAnggota} | ${r.kodeEksemplar}`,
        sublabel: `${r.judulBuku} · Jatuh tempo ${fmtDate(r.jatuhTempo)}`,
      })),
    [activeRows],
  );

  const previewJatuhTempo = selected
    ? addDaysIso(selected.jatuhTempo, selected.lamaPinjamHari)
    : '';

  async function prosesPerpanjangan(itemId: number, fromForm: boolean) {
    if (fromForm) setBusy(true);
    else setRowBusyId(itemId);
    setMsg(null);

    try {
      const res = await fetch(`/api/item-peminjaman/${itemId}/perpanjang`, { method: 'POST' });
      const json = await readJson<RenewApiResponse>(res);

      if (!res.ok || !json.data) {
        setMsg({
          type: 'error',
          text: json.message ?? 'Perpanjangan gagal diproses oleh server.',
        });
        return;
      }

      const updatedItem = json.data.itemPeminjaman;
      const newPerp = json.data.perpanjangan;

      setRows((prev) =>
        prev.map((r) =>
          r.itemId === itemId
            ? {
                ...r,
                jatuhTempo: updatedItem.jatuhTempo,
                status: updatedItem.status,
                jumlahPerpanjangan: r.jumlahPerpanjangan + 1,
                riwayat: [
                  ...r.riwayat,
                  {
                    id: newPerp.id,
                    tanggalPerpanjangan: newPerp.tanggalPerpanjangan,
                    jatuhTempoBaru: newPerp.jatuhTempoBaru,
                  },
                ],
              }
            : r,
        ),
      );

      const targetRow = rows.find((r) => r.itemId === itemId);
      setMsg({
        type: 'success',
        text: `Perpanjangan ${targetRow?.judulBuku ?? 'buku'} (${targetRow?.kodeEksemplar ?? ''}) berhasil. Jatuh tempo baru: ${fmtDate(updatedItem.jatuhTempo)}.`,
      });
      if (fromForm) setSelectedStr('');
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan jaringan saat memproses perpanjangan.' });
    } finally {
      if (fromForm) setBusy(false);
      else setRowBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusFilter && r.status !== statusFilter) return false;
        if (!needle) return true;
        return (
          r.namaAnggota.toLowerCase().includes(needle) ||
          r.identitas.toLowerCase().includes(needle) ||
          r.kodeEksemplar.toLowerCase().includes(needle) ||
          r.judulBuku.toLowerCase().includes(needle) ||
          statusLabel(r.status).toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => {
        const aActive = a.status === 'DIPINJAM' || a.status === 'DIPERPANJANG' ? 1 : 0;
        const bActive = b.status === 'DIPINJAM' || b.status === 'DIPERPANJANG' ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        if (b.jumlahPerpanjangan !== a.jumlahPerpanjangan) {
          return b.jumlahPerpanjangan - a.jumlahPerpanjangan;
        }
        return b.itemId - a.itemId;
      });
  }, [rows, q, statusFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const jatuhTempoLama = (r: RenewalRow): string => {
    if (r.riwayat.length === 0) return fmtDate(r.jatuhTempo);
    const last = r.riwayat[r.riwayat.length - 1];
    return fmtDate(addDaysIso(last.jatuhTempoBaru, -r.lamaPinjamHari));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perpanjangan Pinjaman"
        breadcrumb="Perpanjangan Pinjaman"
        subtitle={
          isPustakawan
            ? 'Proses perpanjangan masa pinjam anggota sesuai ketentuan dan batas maksimal.'
            : 'Ajukan perpanjangan masa pinjam buku Anda sesuai ketentuan perpustakaan.'
        }
      />

      {msg ? (
        <div className="no-print">
          <AlertBox variant={msg.type}>{msg.text}</AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Form Perpanjangan Pinjaman</h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilih pinjaman aktif yang akan diperpanjang masa berlakunya
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selected) void prosesPerpanjangan(selected.itemId, true);
          }}
        >
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <label className="label" htmlFor="prp-cari">
                  Cari Peminjaman Aktif (Nama Anggota / Kode Eksemplar)
                </label>
                <SearchSelect
                  id="prp-cari"
                  options={activeOptions}
                  value={selectedStr}
                  onChange={(v) => {
                    setSelectedStr(v);
                    setMsg(null);
                  }}
                  placeholder="Ketik nama anggota, NIM, atau kode eksemplar..."
                  emptyText="Tidak ada pinjaman aktif yang cocok."
                />
              </div>

              {selected ? (
                <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4 text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">
                    {selected.judulBuku} <span className="font-mono text-slate-500">({selected.kodeEksemplar})</span>
                  </p>
                  <p className="mt-1 text-slate-500">
                    Anggota: {selected.namaAnggota} ({statusLabel(selected.kategori)})
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="submit" disabled={busy || !selected} className="btn-primary">
                  <PerpanjanganIcon className="h-4 w-4" />
                  {busy ? 'Sedang diproses...' : 'Proses Perpanjangan'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStr('');
                    setMsg(null);
                  }}
                  className="btn-outline"
                >
                  Reset Form
                </button>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div>
                <label className="label" htmlFor="prp-jt-lama">
                  Tanggal Jatuh Tempo Saat Ini
                </label>
                <input
                  id="prp-jt-lama"
                  type="text"
                  readOnly
                  value={selected ? fmtDate(selected.jatuhTempo) : ''}
                  placeholder="-"
                  className="input input-readonly"
                />
              </div>

              <div>
                <label className="label" htmlFor="prp-maks">
                  Batas Maksimal Perpanjangan
                </label>
                <input
                  id="prp-maks"
                  type="text"
                  readOnly
                  value={
                    selected
                      ? `Maksimal ${selected.maxPerpanjangan} kali perpanjangan (terpakai ${selected.jumlahPerpanjangan} kali)`
                      : ''
                  }
                  placeholder="-"
                  className="input input-readonly"
                />
              </div>

              <div>
                <label className="label" htmlFor="prp-jt-baru">
                  Tanggal Jatuh Tempo Baru
                </label>
                <input
                  id="prp-jt-baru"
                  type="text"
                  readOnly
                  value={
                    previewJatuhTempo
                      ? `${fmtDate(previewJatuhTempo)} (Otomatis: +${selected?.lamaPinjamHari} hari)`
                      : ''
                  }
                  placeholder="-"
                  className="input input-readonly font-semibold text-[#0868CE]"
                />
              </div>
            </div>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Perpanjangan Pinjaman</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Daftar riwayat perpanjangan masa pinjam buku sedang aktif maupun yang telah dikembalikan.
          </p>
        </div>

        <div className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12">
          <div className="md:col-span-7">
            <label htmlFor="lprp-q" className="label">
              Pencarian
            </label>
            <input
              id="lprp-q"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="input"
              placeholder="Cari nama, kode eksemplar, atau status..."
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="lprp-status" className="label">
              Status
            </label>
            <select
              id="lprp-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">Semua Status</option>
              <option value="DIPINJAM">Dipinjam</option>
              <option value="DIPERPANJANG">Diperpanjang</option>
              <option value="KEMBALI">Kembali</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => {
                setQ('');
                setStatusFilter('');
                setPage(1);
              }}
              className="btn-outline w-full"
            >
              Reset Filter
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Nama Anggota</th>
                <th>Kode Eksemplar</th>
                <th>Judul Buku</th>
                <th>Tgl Pinjam Awal</th>
                <th>Jatuh Tempo Lama</th>
                <th>Jatuh Tempo Baru</th>
                <th>Perpanjangan Ke</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada data pinjaman yang sesuai.
                  </td>
                </tr>
              ) : (
                pageItems.map((r) => {
                  const isActive = r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG';
                  return (
                    <tr key={r.itemId}>
                      <td className="font-semibold text-slate-800">{r.namaAnggota}</td>
                      <td className="font-mono text-xs font-semibold text-slate-700">{r.kodeEksemplar}</td>
                      <td className="max-w-[200px] text-xs text-slate-700">
                        <span className="line-clamp-2">{r.judulBuku}</span>
                      </td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalPinjam)}</td>
                      <td className="whitespace-nowrap text-xs">{jatuhTempoLama(r)}</td>
                      <td className="whitespace-nowrap text-xs font-semibold text-slate-800">
                        {fmtDate(r.jatuhTempo)}
                      </td>
                      <td className="whitespace-nowrap text-xs font-medium text-slate-600">
                        {r.jumlahPerpanjangan} dari {r.maxPerpanjangan}
                      </td>
                      <td>
                        <Badge status={r.status} />
                      </td>
                      <td>
                        {isActive ? (
                          <button
                            type="button"
                            disabled={
                              rowBusyId === r.itemId || r.jumlahPerpanjangan >= r.maxPerpanjangan
                            }
                            title={
                              r.jumlahPerpanjangan >= r.maxPerpanjangan
                                ? 'Batas maksimal perpanjangan telah tercapai'
                                : undefined
                            }
                            onClick={() => void prosesPerpanjangan(r.itemId, false)}
                            className="btn-soft px-2.5 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {rowBusyId === r.itemId ? 'Memproses...' : 'Perpanjang'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          total={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          itemLabel="pinjaman"
        />
      </section>
    </div>
  );
}

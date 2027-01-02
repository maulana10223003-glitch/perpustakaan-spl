'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  diffDaysLateUtc,
  fmtDate,
  readJson,
  rupiah,
  statusLabel,
  todayYmd,
} from '@/lib/format';
import type { Kategori } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { SearchSelect } from '@/components/search-select';

const PAGE_SIZE = 5;

export type ReturnRow = {
  itemId: number;
  namaAnggota: string;
  identitas: string;
  kategori: Kategori;
  kodeEksemplar: string;
  judulBuku: string;
  jatuhTempo: string;
  status: string;
  tarifDendaPerHari: number;
  tanggalKembali: string | null;
  kondisi: string | null;
  keterlambatanHari: number;
  dendaId: number | null;
  dendaNominal: number;
  dendaStatus: string | null;
};

type PengembalianApiResponse = {
  data?: {
    pengembalian: {
      tanggalKembali: string;
      kondisi: string;
      keterlambatanHari: number;
    };
    denda: { id: number; nominal: number; status: string } | null;
    keterlambatanHari: number;
    statusEksemplar: string;
    itemPeminjamanId: number;
  };
  message?: string;
};

export function PengembalianClient({
  initialRows,
  showDendaTable,
}: {
  initialRows: ReturnRow[];
  showDendaTable: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ReturnRow[]>(initialRows);

  const [selectedItemStr, setSelectedItemStr] = useState('');
  const [kondisi, setKondisi] = useState('BAIK');
  const [tanggalKembali, setTanggalKembali] = useState(todayYmd);
  const [statusBayar, setStatusBayar] = useState('BELUM_LUNAS');

  const [q, setQ] = useState('');
  const [statusDendaFilter, setStatusDendaFilter] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [lunasBusyId, setLunasBusyId] = useState<number | null>(null);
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

  const selectedItem = useMemo(
    () => activeRows.find((r) => String(r.itemId) === selectedItemStr) ?? null,
    [activeRows, selectedItemStr],
  );

  const hariTerlambat = selectedItem
    ? diffDaysLateUtc(selectedItem.jatuhTempo, tanggalKembali)
    : 0;
  const estimasiDenda = hariTerlambat * (selectedItem?.tarifDendaPerHari ?? 0);

  const activeOptions = useMemo(
    () =>
      activeRows.map((r) => ({
        value: String(r.itemId),
        label: `${r.identitas} - ${r.namaAnggota} | ${r.kodeEksemplar}`,
        sublabel: `${r.judulBuku} · Jatuh tempo ${fmtDate(r.jatuhTempo)}`,
      })),
    [activeRows],
  );

  function resetForm() {
    setSelectedItemStr('');
    setKondisi('BAIK');
    setTanggalKembali(todayYmd());
    setStatusBayar('BELUM_LUNAS');
  }

  function pilihItem(itemId: number) {
    setSelectedItemStr(String(itemId));
    setKondisi('BAIK');
    setTanggalKembali(todayYmd());
    setStatusBayar('BELUM_LUNAS');
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    if (!selectedItem) {
      setMsg({ type: 'error', text: 'Pilih item pinjaman aktif yang akan dikembalikan.' });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/pengembalian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemPeminjamanId: selectedItem.itemId,
          tanggalKembali,
          kondisi,
        }),
      });
      const json = await readJson<PengembalianApiResponse>(res);
      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal memproses pengembalian.' });
        return;
      }

      const result = json.data;
      let finalDenda = result.denda;
      let putErrorText: string | null = null;

      if (finalDenda && statusBayar === 'LUNAS') {
        const putRes = await fetch(`/api/denda/${finalDenda.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'LUNAS' }),
        });
        const putJson = await readJson<{ data?: { status?: string }; message?: string }>(putRes);
        if (putRes.ok) {
          finalDenda = { ...finalDenda, status: putJson.data?.status ?? 'LUNAS' };
        } else {
          putErrorText = `Pengembalian tercatat, tetapi status denda gagal diubah menjadi lunas: ${putJson.message ?? 'kesalahan server'}.`;
        }
      }

      setRows((prev) =>
        prev.map((r) =>
          r.itemId === selectedItem.itemId
            ? {
                ...r,
                status: 'KEMBALI',
                tanggalKembali: result.pengembalian.tanggalKembali,
                kondisi: result.pengembalian.kondisi,
                keterlambatanHari: result.keterlambatanHari,
                dendaId: finalDenda ? finalDenda.id : r.dendaId,
                dendaNominal: finalDenda ? finalDenda.nominal : r.dendaNominal,
                dendaStatus: finalDenda ? finalDenda.status : r.dendaStatus,
              }
            : r,
        ),
      );

      const nominalFinal = finalDenda ? finalDenda.nominal : 0;
      resetForm();
      if (putErrorText) {
        setMsg({ type: 'error', text: putErrorText });
      } else {
        setMsg({
          type: 'success',
          text: `Pengembalian ${selectedItem.judulBuku} (${selectedItem.kodeEksemplar}) berhasil dicatat. ${
            nominalFinal > 0
              ? `Denda ${rupiah(nominalFinal)} (${finalDenda?.status === 'LUNAS' ? 'Lunas' : 'Belum Lunas'}).`
              : 'Tanpa denda keterlambatan.'
          }`,
        });
      }
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan jaringan saat memproses pengembalian.' });
    } finally {
      setBusy(false);
    }
  }

  async function tandaiLunas(row: ReturnRow) {
    if (!row.dendaId) return;
    setLunasBusyId(row.dendaId);
    setMsg(null);
    try {
      const res = await fetch(`/api/denda/${row.dendaId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'LUNAS' }),
      });
      const json = await readJson<{ message?: string }>(res);
      if (!res.ok) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal menandai denda sebagai lunas.' });
        return;
      }
      setRows((prev) =>
        prev.map((r) => (r.dendaId === row.dendaId ? { ...r, dendaStatus: 'LUNAS' } : r)),
      );
      setMsg({
        type: 'success',
        text: `Denda ${rupiah(row.dendaNominal)} milik ${row.namaAnggota} telah ditandai lunas.`,
      });
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Gagal menghubungi server saat memperbarui denda.' });
    } finally {
      setLunasBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusDendaFilter === 'TANPA_DENDA') {
          if (r.dendaStatus !== null) return false;
        } else if (statusDendaFilter && r.dendaStatus !== statusDendaFilter) {
          return false;
        }
        if (!needle) return true;
        return (
          r.namaAnggota.toLowerCase().includes(needle) ||
          r.identitas.toLowerCase().includes(needle) ||
          r.kodeEksemplar.toLowerCase().includes(needle) ||
          r.judulBuku.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => {
        if (a.tanggalKembali && b.tanggalKembali) {
          return new Date(b.tanggalKembali).getTime() - new Date(a.tanggalKembali).getTime();
        }
        if (a.tanggalKembali) return -1;
        if (b.tanggalKembali) return 1;
        return b.itemId - a.itemId;
      });
  }, [rows, q, statusDendaFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengembalian & Denda"
        breadcrumb="Pengembalian Buku"
        subtitle="Proses pengembalian buku, hitung denda keterlambatan secara otomatis, dan kelola pelunasan denda."
      />

      {msg ? (
        <div className="no-print">
          <AlertBox variant={msg.type}>{msg.text}</AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Form Pengembalian &amp; Denda</h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilih pinjaman aktif berdasarkan nama anggota atau kode eksemplar buku
          </p>
        </div>

        <form onSubmit={onSubmit}>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <label className="label" htmlFor="kmb-cari">
                  Cari Aktif (Nama Anggota/Kode Eksemplar)
                </label>
                <SearchSelect
                  id="kmb-cari"
                  options={activeOptions}
                  value={selectedItemStr}
                  onChange={(v) => {
                    setSelectedItemStr(v);
                    setMsg(null);
                  }}
                  placeholder="Ketik nama anggota, NIM, atau kode eksemplar..."
                  emptyText="Tidak ada pinjaman aktif yang cocok."
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Tersedia {activeRows.length} item pinjaman aktif yang belum dikembalikan.
                </p>
              </div>

              {selectedItem ? (
                <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4 text-xs text-slate-700">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p>
                      <span className="text-slate-500">Anggota:</span>{' '}
                      <strong className="text-slate-800">{selectedItem.namaAnggota}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Kode Eksemplar:</span>{' '}
                      <strong className="font-mono text-slate-800">{selectedItem.kodeEksemplar}</strong>
                    </p>
                    <p className="sm:col-span-2">
                      <span className="text-slate-500">Judul Buku:</span>{' '}
                      <strong className="text-slate-800">{selectedItem.judulBuku}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Jatuh Tempo:</span>{' '}
                      <strong className="text-slate-800">{fmtDate(selectedItem.jatuhTempo)}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500">Status Saat Ini:</span>{' '}
                      <strong className="text-slate-800">{statusLabel(selectedItem.status)}</strong>
                    </p>
                  </div>
                </div>
              ) : null}

              <div>
                <label htmlFor="kmb-kondisi" className="label">
                  Kondisi Buku Saat Kembali
                </label>
                <select
                  id="kmb-kondisi"
                  value={kondisi}
                  onChange={(e) => setKondisi(e.target.value)}
                  className="input"
                >
                  <option value="BAIK">Baik</option>
                  <option value="RUSAK_RINGAN">Rusak Ringan</option>
                  <option value="RUSAK_BERAT">Rusak Berat</option>
                </select>
                {kondisi !== 'BAIK' ? (
                  <p className="mt-1.5 text-xs text-amber-600">
                    Kondisi bukan Baik akan mengubah status eksemplar menjadi Rusak.
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="submit" disabled={busy || !selectedItem} className="btn-primary">
                  {busy ? 'Sedang diproses...' : 'Proses Pengembalian & Denda'}
                </button>
                <button type="button" onClick={resetForm} className="btn-outline">
                  Reset
                </button>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div>
                <label htmlFor="kmb-tanggal" className="label">
                  Tanggal Kembali
                </label>
                <input
                  id="kmb-tanggal"
                  type="date"
                  required
                  value={tanggalKembali}
                  onChange={(e) => setTanggalKembali(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <p className="label">Perhitungan Denda Otomatis</p>
                <div
                  className={`rounded-xl border px-4 py-4 ${
                    estimasiDenda > 0
                      ? 'border-red-200 bg-red-50/80'
                      : 'border-emerald-200 bg-emerald-50/70'
                  }`}
                >
                  {selectedItem ? (
                    <>
                      <p
                        className={`text-xl font-extrabold ${
                          estimasiDenda > 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {rupiah(estimasiDenda)}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {estimasiDenda > 0
                          ? `${hariTerlambat} hari × ${rupiah(selectedItem.tarifDendaPerHari)}/hari`
                          : 'Tidak ada keterlambatan pengembalian buku'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Nominal denda dihitung otomatis setelah item pinjaman dipilih.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="kmb-status-bayar" className="label">
                  Status Pembayaran Denda
                </label>
                <select
                  id="kmb-status-bayar"
                  value={statusBayar}
                  disabled={estimasiDenda === 0}
                  onChange={(e) => setStatusBayar(e.target.value)}
                  className="input disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="BELUM_LUNAS">Belum Lunas</option>
                  <option value="LUNAS">Lunas</option>
                </select>
              </div>
            </div>
          </div>
        </form>
      </section>

      {showDendaTable ? (
        <section id="denda" className="card scroll-mt-24 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-bold text-slate-900">Daftar Pengembalian &amp; Status Denda</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Daftar riwayat pengembalian buku beserta status denda dan pelunasannya.
            </p>
          </div>

          <div className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12">
            <div className="md:col-span-7">
              <label htmlFor="ldenda-q" className="label">
                Pencarian
              </label>
              <input
                id="ldenda-q"
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                className="input"
                placeholder="Cari nama, atau kode eksemplar..."
              />
            </div>
            <div className="md:col-span-3">
              <label htmlFor="ldenda-status" className="label">
                Status Denda
              </label>
              <select
                id="ldenda-status"
                value={statusDendaFilter}
                onChange={(e) => {
                  setStatusDendaFilter(e.target.value);
                  setPage(1);
                }}
                className="input"
              >
                <option value="">Semua Status Denda</option>
                <option value="BELUM_LUNAS">Belum Lunas</option>
                <option value="LUNAS">Lunas</option>
                <option value="TANPA_DENDA">Tanpa Denda</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setStatusDendaFilter('');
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
                  <th>Tanggal Kembali</th>
                  <th>Kondisi</th>
                  <th>Denda</th>
                  <th>Status Denda</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      Tidak ada data yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  pageItems.map((r) => {
                    const isActive = r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG';
                    return (
                      <tr key={r.itemId}>
                        <td>
                          <p className="font-semibold text-slate-800">{r.namaAnggota}</p>
                          <p className="font-mono text-[11px] text-slate-400">{r.identitas}</p>
                        </td>
                        <td className="font-mono text-xs font-semibold text-slate-700">{r.kodeEksemplar}</td>
                        <td className="max-w-[220px] text-xs text-slate-700">
                          <span className="line-clamp-2">{r.judulBuku}</span>
                        </td>
                        <td className="whitespace-nowrap text-xs">
                          {r.tanggalKembali ? (
                            fmtDate(r.tanggalKembali)
                          ) : (
                            <span title={`Jatuh tempo ${fmtDate(r.jatuhTempo)}`} className="text-slate-400">
                              Belum kembali
                            </span>
                          )}
                        </td>
                        <td>
                          {r.kondisi ? <Badge status={r.kondisi} /> : <span className="text-slate-400">-</span>}
                        </td>
                        <td className="whitespace-nowrap text-xs font-semibold text-slate-700">
                          {rupiah(r.dendaNominal)}
                        </td>
                        <td>
                          {r.dendaStatus ? (
                            <Badge status={r.dendaStatus} />
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td>
                          <div className="flex flex-wrap items-center gap-2">
                            {isActive ? (
                              <button
                                type="button"
                                onClick={() => pilihItem(r.itemId)}
                                className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-[#0868CE] hover:bg-sky-100"
                              >
                                Pilih
                              </button>
                            ) : null}
                            {r.dendaStatus === 'BELUM_LUNAS' && r.dendaId !== null ? (
                              <button
                                type="button"
                                disabled={lunasBusyId === r.dendaId}
                                onClick={() => void tandaiLunas(r)}
                                className="btn-primary px-2.5 py-1.5 text-xs"
                              >
                                {lunasBusyId === r.dendaId ? 'Memproses...' : 'Tandai Lunas'}
                              </button>
                            ) : null}
                            {!isActive && r.dendaStatus !== 'BELUM_LUNAS' ? (
                              <span className="text-xs text-slate-400">-</span>
                            ) : null}
                          </div>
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
            itemLabel="transaksi"
          />
        </section>
      ) : null}
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtDate, readJson, rupiah, shiftYmd, statusLabel, todayYmd } from '@/lib/format';
import type { AturanDto, Kategori } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { SearchSelect } from '@/components/search-select';
import { PlusIcon } from '@/components/icons';

const PAGE_SIZE = 5;

export type AnggotaOption = {
  id: number;
  nama: string;
  kategori: Kategori;
  status: string;
  identitas: string;
  aturan: AturanDto;
  jumlahPinjamanAktif: number;
};

export type EksemplarOption = {
  id: string;
  lokasiRak: string | null;
  bukuId: number;
  judulBuku: string;
  isbn: string;
};

export type LoanRow = {
  itemId: number;
  anggotaId: number;
  namaAnggota: string;
  kategori: Kategori;
  identitas: string;
  kodeEksemplar: string;
  judulBuku: string;
  tanggalPinjam: string;
  jatuhTempo: string;
  status: string;
};

type PostLoanItem = {
  id: number;
  eksemplarId: string;
  jatuhTempo: string;
  status: string;
  eksemplar: { id: string; buku: { id: number; judul: string; isbn: string } };
};

export function PeminjamanClient({
  initialAnggota,
  initialEksemplar,
  initialRows,
  nowMs,
}: {
  initialAnggota: AnggotaOption[];
  initialEksemplar: EksemplarOption[];
  initialRows: LoanRow[];
  nowMs: number;
}) {
  const router = useRouter();
  const [anggotaList, setAnggotaList] = useState<AnggotaOption[]>(initialAnggota);
  const [eksemplarList, setEksemplarList] = useState<EksemplarOption[]>(initialEksemplar);
  const [rows, setRows] = useState<LoanRow[]>(initialRows);

  const [anggotaIdStr, setAnggotaIdStr] = useState('');
  const [pickedEks, setPickedEks] = useState('');
  const [selectedItems, setSelectedItems] = useState<EksemplarOption[]>([]);
  const [tanggalPinjam, setTanggalPinjam] = useState(todayYmd);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const [prevInit, setPrevInit] = useState({ initialAnggota, initialEksemplar, initialRows });
  if (
    prevInit.initialAnggota !== initialAnggota ||
    prevInit.initialEksemplar !== initialEksemplar ||
    prevInit.initialRows !== initialRows
  ) {
    setPrevInit({ initialAnggota, initialEksemplar, initialRows });
    setAnggotaList(initialAnggota);
    setEksemplarList(initialEksemplar);
    setRows(initialRows);
  }

  const selectedAnggota = useMemo(
    () => anggotaList.find((a) => String(a.id) === anggotaIdStr) ?? null,
    [anggotaList, anggotaIdStr],
  );

  const sisaKuota = selectedAnggota
    ? Math.max(0, selectedAnggota.aturan.maxBuku - selectedAnggota.jumlahPinjamanAktif)
    : 0;

  const estimasiJatuhTempo =
    selectedAnggota && tanggalPinjam
      ? shiftYmd(tanggalPinjam, selectedAnggota.aturan.lamaPinjamHari)
      : null;

  const anggotaSelectOptions = useMemo(
    () =>
      anggotaList.map((a) => ({
        value: String(a.id),
        label: `${a.identitas} - ${a.nama}`,
        sublabel:
          a.status === 'AKTIF'
            ? `${statusLabel(a.kategori)} · Pinjaman aktif ${a.jumlahPinjamanAktif}/${a.aturan.maxBuku} buku`
            : `Status ${statusLabel(a.status)} - tidak dapat meminjam`,
        disabled: a.status !== 'AKTIF',
      })),
    [anggotaList],
  );

  const eksemplarSelectOptions = useMemo(() => {
    const chosen = new Set(selectedItems.map((s) => s.id));
    return eksemplarList
      .filter((e) => !chosen.has(e.id))
      .map((e) => ({
        value: e.id,
        label: `${e.id} - ${e.judulBuku}`,
        sublabel: `ISBN ${e.isbn}${e.lokasiRak ? ` · Rak ${e.lokasiRak}` : ''}`,
      }));
  }, [eksemplarList, selectedItems]);

  function addEksemplar(eksId: string) {
    setPickedEks('');
    setMsg(null);
    if (!eksId) return;
    if (!selectedAnggota) {
      setMsg({ type: 'info', text: 'Pilih anggota terlebih dahulu sebelum menambahkan eksemplar.' });
      return;
    }
    if (selectedItems.some((s) => s.id === eksId)) return;
    if (selectedItems.length >= sisaKuota) {
      setMsg({
        type: 'error',
        text: `Jumlah item melebihi sisa kuota anggota (${sisaKuota} buku tersisa dari maksimal ${selectedAnggota.aturan.maxBuku} buku).`,
      });
      return;
    }
    const eks = eksemplarList.find((e) => e.id === eksId);
    if (eks) setSelectedItems((prev) => [...prev, eks]);
  }

  function resetForm() {
    setAnggotaIdStr('');
    setPickedEks('');
    setSelectedItems([]);
    setTanggalPinjam(todayYmd());
    setMsg(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    if (!selectedAnggota) {
      setMsg({ type: 'error', text: 'Pilih anggota yang akan meminjam.' });
      return;
    }
    if (selectedItems.length === 0) {
      setMsg({ type: 'error', text: 'Pilih minimal satu eksemplar buku untuk dipinjam.' });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/peminjaman', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anggotaId: selectedAnggota.id,
          tanggalPinjam,
          items: selectedItems.map((it) => ({ eksemplarId: it.id })),
        }),
      });
      const json = await readJson<{
        data?: {
          id: number;
          tanggalPinjam: string;
          anggota: { id: number; nama: string; kategori: Kategori };
          itemPeminjaman: PostLoanItem[];
        };
        message?: string;
      }>(res);

      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal mencatat peminjaman.' });
        return;
      }

      const created = json.data;
      const newRows: LoanRow[] = created.itemPeminjaman.map((it) => ({
        itemId: it.id,
        anggotaId: created.anggota.id,
        namaAnggota: created.anggota.nama,
        kategori: created.anggota.kategori,
        identitas: selectedAnggota.identitas,
        kodeEksemplar: it.eksemplarId,
        judulBuku: it.eksemplar.buku.judul,
        tanggalPinjam: created.tanggalPinjam,
        jatuhTempo: it.jatuhTempo,
        status: it.status,
      }));

      const borrowedIds = new Set(selectedItems.map((s) => s.id));
      setRows((prev) => [...newRows, ...prev]);
      setEksemplarList((prev) => prev.filter((e) => !borrowedIds.has(e.id)));
      setAnggotaList((prev) =>
        prev.map((a) =>
          a.id === selectedAnggota.id
            ? { ...a, jumlahPinjamanAktif: a.jumlahPinjamanAktif + newRows.length }
            : a,
        ),
      );
      setSelectedItems([]);
      setPickedEks('');
      setPage(1);
      setMsg({
        type: 'success',
        text: `Peminjaman untuk ${selectedAnggota.nama} berhasil dicatat (${newRows.length} item, jatuh tempo ${fmtDate(newRows[0]?.jatuhTempo)}).`,
      });
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan jaringan saat mencatat peminjaman.' });
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const now = nowMs;
    return rows.filter((r) => {
      const overdue =
        (r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG') &&
        new Date(r.jatuhTempo).getTime() < now;
      if (statusFilter === 'TERLAMBAT' && !overdue) return false;
      if (statusFilter && statusFilter !== 'TERLAMBAT' && r.status !== statusFilter) {
        return false;
      }
      if (!needle) return true;
      return (
        r.namaAnggota.toLowerCase().includes(needle) ||
        r.identitas.toLowerCase().includes(needle) ||
        r.judulBuku.toLowerCase().includes(needle) ||
        r.kodeEksemplar.toLowerCase().includes(needle)
      );
    });
  }, [rows, q, statusFilter, nowMs]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Peminjaman"
        breadcrumb="Transaksi Peminjaman"
        subtitle="Catat transaksi peminjaman buku baru dan pantau daftar pinjaman anggota."
      />

      {msg ? (
        <div className="no-print">
          <AlertBox
            variant={msg.type === 'success' ? 'success' : msg.type === 'error' ? 'error' : 'info'}
          >
            {msg.text}
          </AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Form Peminjaman Baru</h2>
          <p className="mt-1 text-xs text-slate-500">
            Pilih anggota aktif dan eksemplar buku yang tersedia untuk dipinjam
          </p>
        </div>

        <form onSubmit={onSubmit}>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <label className="label" htmlFor="pjm-anggota">
                  Anggota (NIM / NIDN / Nama)
                </label>
                <SearchSelect
                  id="pjm-anggota"
                  options={anggotaSelectOptions}
                  value={anggotaIdStr}
                  onChange={(v) => {
                    setAnggotaIdStr(v);
                    setMsg(null);
                    const nextA = anggotaList.find((a) => String(a.id) === v);
                    if (nextA) {
                      const nextSisa = Math.max(0, nextA.aturan.maxBuku - nextA.jumlahPinjamanAktif);
                      if (selectedItems.length > nextSisa) {
                        setSelectedItems((prev) => prev.slice(0, nextSisa));
                      }
                    }
                  }}
                  placeholder="Ketik atau pilih NIM, NIDN, atau nama anggota..."
                  emptyText="Anggota tidak ditemukan."
                />
                {selectedAnggota ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Status anggota: <strong>{statusLabel(selectedAnggota.status)}</strong> · Pinjaman
                    aktif: {selectedAnggota.jumlahPinjamanAktif} · Sisa kuota:{' '}
                    <strong className="text-[#0868CE]">{sisaKuota} buku</strong>
                  </p>
                ) : null}
              </div>

              <div>
                <label className="label" htmlFor="pjm-eksemplar">
                  Eksemplar Buku / Judul
                </label>
                <SearchSelect
                  id="pjm-eksemplar"
                  options={eksemplarSelectOptions}
                  value={pickedEks}
                  onChange={addEksemplar}
                  placeholder={
                    selectedAnggota
                      ? 'Ketik judul buku atau kode eksemplar untuk menambahkan...'
                      : 'Pilih anggota dahulu, lalu pilih eksemplar...'
                  }
                  emptyText="Tidak ada eksemplar tersedia lainnya."
                />
              </div>

              <div className="rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                  <p className="text-xs font-semibold text-slate-700">Item yang Akan Dipinjam</p>
                  <span className="text-xs font-semibold text-[#0868CE]">
                    {selectedItems.length} buku dipilih
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th className="py-2">No</th>
                        <th className="py-2">Kode Eksemplar</th>
                        <th className="py-2">Judul Buku</th>
                        <th className="py-2">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedItems.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                            Belum ada eksemplar dipilih.
                          </td>
                        </tr>
                      ) : (
                        selectedItems.map((it, idx) => (
                          <tr key={it.id}>
                            <td className="py-2.5 text-xs">{idx + 1}</td>
                            <td className="py-2.5 font-mono text-xs font-semibold text-slate-700">
                              {it.id}
                            </td>
                            <td className="py-2.5 text-xs font-medium text-slate-800">{it.judulBuku}</td>
                            <td className="py-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedItems((prev) => prev.filter((s) => s.id !== it.id))
                                }
                                className="rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="submit" disabled={busy} className="btn-primary">
                  <PlusIcon className="h-4 w-4" />
                  {busy ? 'Sedang diproses...' : 'Catat Peminjaman'}
                </button>
                <button type="button" onClick={resetForm} className="btn-outline">
                  Reset Form
                </button>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div>
                <label htmlFor="pjm-tanggal" className="label">
                  Tanggal Pinjam
                </label>
                <input
                  id="pjm-tanggal"
                  type="date"
                  required
                  value={tanggalPinjam}
                  onChange={(e) => setTanggalPinjam(e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <p className="label">Aturan Peminjaman Terdeteksi</p>
                <div className="rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3.5 text-sm text-slate-700">
                  {selectedAnggota ? (
                    <>
                      <p className="font-semibold text-[#0868CE]">
                        {statusLabel(selectedAnggota.kategori)} - Maks {selectedAnggota.aturan.maxBuku} buku,{' '}
                        {selectedAnggota.aturan.lamaPinjamHari} hari
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        Tarif denda keterlambatan: {rupiah(selectedAnggota.aturan.tarifDendaPerHari)}/hari ·
                        Maks perpanjangan {selectedAnggota.aturan.maxPerpanjangan} kali
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Aturan peminjaman akan tampil otomatis setelah anggota dipilih.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="label">Tanggal Jatuh Tempo Terhitung</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm">
                  {estimasiJatuhTempo ? (
                    <span className="font-semibold text-slate-800">
                      {fmtDate(`${estimasiJatuhTempo}T00:00:00.000Z`)}{' '}
                      <span className="ml-1 text-xs font-normal text-slate-500">
                        (Otomatis: +{selectedAnggota?.aturan.lamaPinjamHari} hari)
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Jatuh tempo dihitung setelah anggota dan tanggal pinjam ditentukan.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Peminjaman</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Rincian setiap item buku yang tercatat dalam transaksi peminjaman
          </p>
        </div>

        <div className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12">
          <div className="md:col-span-7">
            <label htmlFor="lpm-q" className="label">
              Pencarian
            </label>
            <input
              id="lpm-q"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="input"
              placeholder="Cari nama, NIM, atau judul buku..."
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="lpm-status" className="label">
              Status
            </label>
            <select
              id="lpm-status"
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
              <option value="TERLAMBAT">Terlambat</option>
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
                <th>Kategori</th>
                <th>Identitas</th>
                <th>Judul Buku</th>
                <th>Kode Eksemplar</th>
                <th>Tanggal Pinjam</th>
                <th>Jatuh Tempo</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada data peminjaman yang sesuai.
                  </td>
                </tr>
              ) : (
                pageItems.map((r) => {
                  const overdue =
                    (r.status === 'DIPINJAM' || r.status === 'DIPERPANJANG') &&
                    new Date(r.jatuhTempo).getTime() < nowMs;
                  return (
                    <tr key={r.itemId}>
                      <td className="font-semibold text-slate-800">{r.namaAnggota}</td>
                      <td className="text-xs">{statusLabel(r.kategori)}</td>
                      <td className="font-mono text-xs">{r.identitas}</td>
                      <td className="max-w-[220px] text-xs font-medium text-slate-700">
                        <span className="line-clamp-2">{r.judulBuku}</span>
                      </td>
                      <td className="font-mono text-xs font-semibold text-slate-700">{r.kodeEksemplar}</td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalPinjam)}</td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.jatuhTempo)}</td>
                      <td>
                        {overdue ? (
                          <Badge status="TERLAMBAT" label="Terlambat" />
                        ) : (
                          <Badge status={r.status} />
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
          itemLabel="item peminjaman"
        />
      </section>
    </div>
  );
}

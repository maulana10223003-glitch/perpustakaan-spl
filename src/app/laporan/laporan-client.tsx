'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fmtDate, readJson, rupiah, statusLabel } from '@/lib/format';
import { flattenRiwayatPeminjaman, loanGroup, type RiwayatPeminjamanApi } from '@/lib/loan-rows';
import type { ItemRowDto } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { DownloadIcon, LaporanIcon, PrinterIcon } from '@/components/icons';

const PAGE_SIZE = 5;

type RingkasanLaporan = {
  totalPeminjaman: number;
  totalPengembalian: number;
  totalDenda: number;
  jumlahDenda: number;
  totalDendaLunas: number;
  jumlahDendaLunas: number;
  totalKeterlambatan: number;
};

type TopBukuItem = {
  eksemplarId: string;
  jumlahPeminjaman: number;
  buku: { id: number; judul: string; isbn: string } | null;
};

type LaporanApiData = {
  periode: { dari: string; sampai: string };
  ringkasan: RingkasanLaporan;
  topBuku: TopBukuItem[];
};

export function LaporanClient({
  initialRows,
  initialDari,
  initialSampai,
}: {
  initialRows: ItemRowDto[];
  initialDari: string;
  initialSampai: string;
}) {
  const [rows, setRows] = useState<ItemRowDto[]>(initialRows);
  const [dari, setDari] = useState(initialDari);
  const [sampai, setSampai] = useState(initialSampai);
  const [statusTransaksi, setStatusTransaksi] = useState('');
  const [kategori, setKategori] = useState('');

  const [applied, setApplied] = useState({
    dari: initialDari,
    sampai: initialSampai,
    status: '',
    kategori: '',
  });

  const [qLocal, setQLocal] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [laporanData, setLaporanData] = useState<LaporanApiData | null>(null);

  const fetchSummary = useCallback(async (dariVal: string, sampaiVal: string) => {
    const params = new URLSearchParams({ dari: dariVal, sampai: sampaiVal });
    const res = await fetch(`/api/laporan?${params.toString()}`);
    const json = await readJson<{ data?: LaporanApiData; message?: string }>(res);
    if (!res.ok || !json.data) {
      throw new Error(json.message ?? 'Gagal mengambil ringkasan laporan.');
    }
    setLaporanData(json.data);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSummary(initialDari, initialSampai).catch((err: Error) =>
        setMsg({ type: 'error', text: err.message }),
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [initialDari, initialSampai, fetchSummary]);

  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  async function generateLaporan(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setMsg(null);
    if (!dari || !sampai || dari > sampai) {
      setMsg({ type: 'error', text: 'Rentang tanggal tidak valid. Pastikan tanggal awal tidak melebihi tanggal akhir.' });
      return;
    }

    setBusy(true);
    try {
      const [, riwayatRes, anggotaRes] = await Promise.all([
        fetchSummary(dari, sampai),
        fetch('/api/riwayat?page=1&pageSize=100'),
        fetch('/api/anggota?page=1&pageSize=100'),
      ]);

      const riwayatJson = await readJson<{ data?: RiwayatPeminjamanApi[]; message?: string }>(
        riwayatRes,
      );
      if (!riwayatRes.ok || !riwayatJson.data) {
        setMsg({ type: 'error', text: riwayatJson.message ?? 'Gagal mengambil rincian transaksi.' });
        return;
      }

      const identitasMap = new Map<number, string>();
      for (const r of initialRows) identitasMap.set(r.anggotaId, r.identitas);
      if (anggotaRes.ok) {
        const agJson = await readJson<{ data?: { id: number; identitas: string | null }[] }>(
          anggotaRes,
        );
        for (const a of agJson.data ?? []) {
          if (a.identitas) identitasMap.set(a.id, a.identitas);
        }
      }

      const nextRows = flattenRiwayatPeminjaman(riwayatJson.data, identitasMap);
      setRows(nextRows);
      setApplied({ dari, sampai, status: statusTransaksi, kategori });
      setPage(1);
      setMsg({
        type: 'success',
        text: `Laporan periode ${fmtDate(dari)} s.d. ${fmtDate(sampai)} berhasil dibuat.`,
      });
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghasilkan laporan dari server.',
      });
    } finally {
      setBusy(false);
    }
  }

  const periodFiltered = useMemo(() => {
    const startMs = new Date(`${applied.dari}T00:00:00.000Z`).getTime();
    const endMs = new Date(`${applied.sampai}T23:59:59.999Z`).getTime();
    return rows.filter((r) => {
      const t = new Date(r.tanggalPinjam).getTime();
      if (t < startMs || t > endMs) return false;
      if (applied.status && loanGroup(r) !== applied.status) return false;
      if (applied.kategori && r.kategori !== applied.kategori) return false;
      return true;
    });
  }, [rows, applied]);

  const filtered = useMemo(() => {
    const needle = qLocal.trim().toLowerCase();
    if (!needle) return periodFiltered;
    return periodFiltered.filter(
      (r) =>
        r.namaAnggota.toLowerCase().includes(needle) ||
        r.judulBuku.toLowerCase().includes(needle) ||
        r.identitas.toLowerCase().includes(needle) ||
        r.kodeEksemplar.toLowerCase().includes(needle) ||
        loanGroup(r).toLowerCase().includes(needle),
    );
  }, [periodFiltered, qLocal]);

  const counts = useMemo(() => {
    let selesai = 0;
    let aktif = 0;
    let terlambat = 0;
    let totalDenda = 0;
    for (const r of filtered) {
      const g = loanGroup(r);
      if (g === 'Selesai') selesai += 1;
      else if (g === 'Aktif') aktif += 1;
      else terlambat += 1;
      totalDenda += r.dendaNominal;
    }
    return { selesai, aktif, terlambat, totalDenda };
  }, [filtered]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function exportCsv() {
    const header = [
      'No',
      'Nama Anggota',
      'Kategori',
      'Identitas',
      'Kode Eksemplar',
      'Judul Buku',
      'Tanggal Pinjam',
      'Tanggal Kembali',
      'Denda (Rp)',
      'Status',
    ];
    const escape = (val: string | number) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [header.map(escape).join(',')];
    filtered.forEach((r, idx) => {
      lines.push(
        [
          idx + 1,
          r.namaAnggota,
          statusLabel(r.kategori),
          r.identitas,
          r.kodeEksemplar,
          r.judulBuku,
          fmtDate(r.tanggalPinjam),
          r.tanggalKembali ? fmtDate(r.tanggalKembali) : '-',
          r.dendaNominal,
          loanGroup(r),
        ]
          .map(escape)
          .join(','),
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-peminjaman-${applied.dari}-sd-${applied.sampai}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setMsg({
      type: 'success',
      text: `File Excel/CSV laporan (${filtered.length} baris) berhasil diekspor.`,
    });
  }

  function renderBadge(r: ItemRowDto) {
    const g = loanGroup(r);
    if (g === 'Selesai') return <Badge status="KEMBALI" label="Selesai" />;
    if (g === 'Terlambat') return <Badge status="TERLAMBAT" label="Terlambat" />;
    return <Badge status="DIPINJAM" label="Aktif" />;
  }

  const kategoriLabel = applied.kategori
    ? statusLabel(applied.kategori)
    : 'Semua Kategori';
  const statusLabelFilter = applied.status || 'Semua Status';

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Laporan Peminjaman"
          breadcrumb="Laporan Peminjaman"
          subtitle="Generate dan cetak laporan transaksi peminjaman, pengembalian, dan denda buku perpustakaan."
        />
      </div>

      <div className="print-only hidden">
        <h1 className="text-lg font-bold text-black">LAPORAN PEMINJAMAN BUKU PERPUSTAKAAN - KAMPUSLIB</h1>
        <p className="mt-1 text-xs text-slate-700">
          Periode Tanggal Pinjam: {fmtDate(applied.dari)} s.d. {fmtDate(applied.sampai)} · Kategori:{' '}
          {kategoriLabel} · Status: {statusLabelFilter}
        </p>
      </div>

      {msg ? (
        <div className="no-print">
          <AlertBox variant={msg.type}>{msg.text}</AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Filter Laporan Peminjaman</h2>
          <p className="mt-1 text-xs text-slate-500">
            Tentukan rentang tanggal dan kriteria filter untuk menyesuaikan laporan data transaksi.
          </p>
        </div>

        <form onSubmit={generateLaporan} className="space-y-5">
          <div className="grid items-end gap-5 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="label">Rentang Tanggal</p>
              <div className="grid grid-cols-2 items-center gap-2">
                <div>
                  <span className="sr-only">Dari tanggal</span>
                  <input
                    type="date"
                    aria-label="Dari tanggal"
                    required
                    value={dari}
                    onChange={(e) => setDari(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <span className="sr-only">Sampai tanggal</span>
                  <input
                    type="date"
                    aria-label="Sampai tanggal"
                    required
                    value={sampai}
                    onChange={(e) => setSampai(e.target.value)}
                    className="input"
                  />
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="lpr-status" className="label">
                Status Transaksi
              </label>
              <select
                id="lpr-status"
                value={statusTransaksi}
                onChange={(e) => setStatusTransaksi(e.target.value)}
                className="input"
              >
                <option value="">Semua Status</option>
                <option value="Selesai">Selesai</option>
                <option value="Aktif">Aktif</option>
                <option value="Terlambat">Terlambat</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="lpr-kategori" className="label">
                Kategori Anggota
              </label>
              <select
                id="lpr-kategori"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="input"
              >
                <option value="">Semua Kategori</option>
                <option value="MAHASISWA">Mahasiswa</option>
                <option value="DOSEN">Dosen</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={() => {
                  setDari(initialDari);
                  setSampai(initialSampai);
                  setStatusTransaksi('');
                  setKategori('');
                  setApplied({
                    dari: initialDari,
                    sampai: initialSampai,
                    status: '',
                    kategori: '',
                  });
                  setQLocal('');
                  setPage(1);
                }}
                className="btn-outline w-full"
              >
                Reset Filter
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
            <button type="submit" disabled={busy} className="btn-primary">
              <LaporanIcon className="h-4 w-4" />
              {busy ? 'Sedang diproses...' : 'Generate Laporan'}
            </button>
            <button type="button" onClick={() => window.print()} className="btn-outline">
              <PrinterIcon className="h-4 w-4" />
              Cetak Laporan (PDF)
            </button>
            <button type="button" onClick={exportCsv} className="btn-outline">
              <DownloadIcon className="h-4 w-4" />
              Export Excel
            </button>
          </div>
        </form>
      </section>

      {laporanData ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="card p-6 lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Ringkasan Resmi Periode Laporan</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Rekapitulasi dari sistem periode {fmtDate(laporanData.periode.dari)} s.d.{' '}
                  {fmtDate(laporanData.periode.sampai)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-sky-50/80 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Transaksi Peminjaman</p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {laporanData.ringkasan.totalPeminjaman}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/80 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Pengembalian Buku</p>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  {laporanData.ringkasan.totalPengembalian}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50/80 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Pengembalian Terlambat</p>
                <p className="mt-1 text-xl font-bold text-amber-700">
                  {laporanData.ringkasan.totalKeterlambatan}
                </p>
              </div>
              <div className="rounded-xl bg-red-50/70 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Total Denda Dicatat</p>
                <p className="mt-1 text-sm font-bold text-red-700">
                  {rupiah(laporanData.ringkasan.totalDenda)}
                </p>
                <p className="text-[10px] text-slate-500">{laporanData.ringkasan.jumlahDenda} denda</p>
              </div>
              <div className="rounded-xl bg-emerald-50/80 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Denda Terlunasi</p>
                <p className="mt-1 text-sm font-bold text-emerald-700">
                  {rupiah(laporanData.ringkasan.totalDendaLunas)}
                </p>
                <p className="text-[10px] text-slate-500">
                  {laporanData.ringkasan.jumlahDendaLunas} lunas
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-[11px] font-semibold text-slate-500">Denda Belum Lunas</p>
                <p className="mt-1 text-sm font-bold text-slate-800">
                  {rupiah(
                    laporanData.ringkasan.totalDenda - laporanData.ringkasan.totalDendaLunas,
                  )}
                </p>
                <p className="text-[10px] text-slate-500">
                  {laporanData.ringkasan.jumlahDenda - laporanData.ringkasan.jumlahDendaLunas} belum
                  lunas
                </p>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-base font-bold text-slate-900">Buku Paling Sering Dipinjam</h2>
            <p className="mt-0.5 text-xs text-slate-500">Berdasarkan eksemplar terpopuler periode ini</p>
            {laporanData.topBuku.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                Belum ada transaksi pada periode ini.
              </p>
            ) : (
              <ol className="mt-4 space-y-2.5">
                {laporanData.topBuku.map((t, idx) => (
                  <li key={t.eksemplarId} className="flex items-center gap-3 text-xs">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-50 font-bold text-[#0868CE]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">
                        {t.buku?.judul ?? `Eksemplar ${t.eksemplarId}`}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">{t.eksemplarId}</p>
                    </div>
                    <span className="whitespace-nowrap font-semibold text-slate-700">
                      {t.jumlahPeminjaman}×
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      ) : null}

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Pratinjau Data Laporan</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rincian transaksi berdasarkan filter tanggal pinjam dan kriteria yang dipilih
            </p>
          </div>
          <div className="no-print w-full lg:w-72">
            <label htmlFor="lpr-cari" className="sr-only">
              Cari data pratinjau
            </label>
            <input
              id="lpr-cari"
              type="search"
              value={qLocal}
              onChange={(e) => {
                setQLocal(e.target.value);
                setPage(1);
              }}
              className="input py-2 text-xs"
              placeholder="Cari nama, judul buku, status..."
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-b border-slate-100 bg-slate-50/50 px-6 py-3.5 text-xs">
          <span className="rounded-lg bg-white px-3 py-1.5 font-semibold text-slate-700 ring-1 ring-slate-200">
            Total Transaksi: {filtered.length}
          </span>
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
            Selesai: {counts.selesai}
          </span>
          <span className="rounded-lg bg-sky-50 px-3 py-1.5 font-semibold text-sky-700 ring-1 ring-sky-200">
            Aktif: {counts.aktif}
          </span>
          <span className="rounded-lg bg-red-50 px-3 py-1.5 font-semibold text-red-700 ring-1 ring-red-200">
            Terlambat: {counts.terlambat}
          </span>
          <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 ring-1 ring-amber-200">
            Total Denda: {rupiah(counts.totalDenda)}
          </span>
        </div>

        {/* Tabel layar (terpaginasi) */}
        <div className="no-print">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Anggota</th>
                  <th>Kategori</th>
                  <th>Identitas</th>
                  <th>Kode Eksemplar</th>
                  <th>Judul Buku</th>
                  <th>Tanggal Pinjam</th>
                  <th>Tanggal Kembali</th>
                  <th>Denda</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-sm text-slate-500">
                      Tidak ada data transaksi pada rentang dan filter ini.
                    </td>
                  </tr>
                ) : (
                  pageItems.map((r, idx) => (
                    <tr key={r.itemId}>
                      <td className="text-xs text-slate-500">{(safePage - 1) * PAGE_SIZE + idx + 1}</td>
                      <td className="font-semibold text-slate-800">{r.namaAnggota}</td>
                      <td className="text-xs">{statusLabel(r.kategori)}</td>
                      <td className="font-mono text-xs">{r.identitas}</td>
                      <td className="font-mono text-xs font-semibold text-slate-700">
                        {r.kodeEksemplar}
                      </td>
                      <td className="max-w-[200px] text-xs font-medium text-slate-700">
                        <span className="line-clamp-2">{r.judulBuku}</span>
                      </td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalPinjam)}</td>
                      <td className="whitespace-nowrap text-xs">
                        {r.tanggalKembali ? fmtDate(r.tanggalKembali) : '-'}
                      </td>
                      <td className="whitespace-nowrap text-xs font-semibold">
                        {rupiah(r.dendaNominal)}
                      </td>
                      <td>{renderBadge(r)}</td>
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
            itemLabel="baris data"
          />
        </div>

        {/* Tabel cetak (seluruh baris terfilter tanpa pagination) */}
        <div className="print-only hidden">
          <div className="print-table-wrap overflow-visible">
            <table className="tbl">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Anggota</th>
                  <th>Kategori</th>
                  <th>Identitas</th>
                  <th>Kode Eksemplar</th>
                  <th>Judul Buku</th>
                  <th>Tanggal Pinjam</th>
                  <th>Tanggal Kembali</th>
                  <th>Denda</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, idx) => (
                  <tr key={r.itemId}>
                    <td>{idx + 1}</td>
                    <td className="font-semibold">{r.namaAnggota}</td>
                    <td>{statusLabel(r.kategori)}</td>
                    <td>{r.identitas}</td>
                    <td>{r.kodeEksemplar}</td>
                    <td>{r.judulBuku}</td>
                    <td>{fmtDate(r.tanggalPinjam)}</td>
                    <td>{r.tanggalKembali ? fmtDate(r.tanggalKembali) : '-'}</td>
                    <td>{rupiah(r.dendaNominal)}</td>
                    <td>{loanGroup(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

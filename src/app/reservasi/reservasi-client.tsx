'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtDate, readJson, statusLabel, todayYmd } from '@/lib/format';
import type { BukuDto, Kategori } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { SearchSelect } from '@/components/search-select';

const PAGE_SIZE = 5;

export type ReservasiRow = {
  id: number;
  anggotaId: number;
  namaAnggota: string;
  kategori: Kategori;
  bukuId: number;
  judulBuku: string;
  isbn: string;
  tanggalAjuan: string;
  status: string;
};

const STATUS_OPTIONS = ['MENUNGGU', 'SIAP_DIAMBIL', 'SELESAI', 'DIBATALKAN'];

type PostReservasiData = {
  id: number;
  anggotaId: number;
  bukuId: number;
  tanggalAjuan: string;
  status: string;
  anggota: { id: number; nama: string };
  buku: { id: number; judul: string; isbn?: string };
};

export function ReservasiClient({
  initialRows,
  bukuList,
  isPustakawan,
  anggotaInfo,
  antreanAwal,
  antreanPerBukuAwal,
  estimasiAwal,
}: {
  initialRows: ReservasiRow[];
  bukuList: BukuDto[];
  isPustakawan: boolean;
  anggotaInfo: { id: number; nama: string; kategori: Kategori; identitas: string } | null;
  antreanAwal: Record<string, number>;
  antreanPerBukuAwal: Record<string, number>;
  estimasiAwal: Record<string, string>;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ReservasiRow[]>(initialRows);
  const [antrean, setAntrean] = useState<Record<string, number>>(antreanAwal);
  const [antreanPerBuku, setAntreanPerBuku] = useState<Record<string, number>>(antreanPerBukuAwal);

  const [bukuIdStr, setBukuIdStr] = useState('');
  const [tanggalReservasi, setTanggalReservasi] = useState(todayYmd);
  const [cekBukuIdStr, setCekBukuIdStr] = useState('');

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [prevProps, setPrevProps] = useState({ initialRows, antreanAwal, antreanPerBukuAwal });
  if (
    prevProps.initialRows !== initialRows ||
    prevProps.antreanAwal !== antreanAwal ||
    prevProps.antreanPerBukuAwal !== antreanPerBukuAwal
  ) {
    setPrevProps({ initialRows, antreanAwal, antreanPerBukuAwal });
    setRows(initialRows);
    setAntrean(antreanAwal);
    setAntreanPerBuku(antreanPerBukuAwal);
  }

  const selectedBuku = useMemo(
    () => bukuList.find((b) => String(b.id) === bukuIdStr) ?? null,
    [bukuList, bukuIdStr],
  );

  const cekBuku = useMemo(
    () => bukuList.find((b) => String(b.id) === cekBukuIdStr) ?? null,
    [bukuList, cekBukuIdStr],
  );

  const bukuOptions = useMemo(
    () =>
      bukuList.map((b) => ({
        value: String(b.id),
        label: `${b.judul} (${b.isbn})`,
        sublabel:
          b.jumlahTersedia === 0
            ? `Semua eksemplar sedang dipinjam - dapat direservasi`
            : `Masih tersedia ${b.jumlahTersedia} eksemplar - tidak perlu reservasi`,
        disabled: b.jumlahTersedia > 0,
      })),
    [bukuList],
  );

  const cekBukuOptions = useMemo(
    () =>
      bukuList.map((b) => ({
        value: String(b.id),
        label: b.judul,
        sublabel: `ISBN ${b.isbn} · Tersedia ${b.jumlahTersedia}/${b.jumlahEksemplar}`,
      })),
    [bukuList],
  );

  const posBaruSelected = selectedBuku
    ? (antreanPerBuku[String(selectedBuku.id)] ?? 0) + 1
    : 0;

  function posisiOf(r: ReservasiRow): number | null {
    if (r.status !== 'MENUNGGU') return null;
    if (isPustakawan) {
      const queue = rows
        .filter((x) => x.bukuId === r.bukuId && x.status === 'MENUNGGU')
        .sort(
          (a, b) =>
            new Date(a.tanggalAjuan).getTime() - new Date(b.tanggalAjuan).getTime() || a.id - b.id,
        );
      const idx = queue.findIndex((x) => x.id === r.id);
      return idx >= 0 ? idx + 1 : (antrean[String(r.id)] ?? null);
    }
    return antrean[String(r.id)] ?? null;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    if (!selectedBuku) {
      setMsg({ type: 'error', text: 'Pilih buku yang ingin direservasi terlebih dahulu.' });
      return;
    }
    if (selectedBuku.jumlahTersedia > 0) {
      setMsg({
        type: 'error',
        text: `Buku "${selectedBuku.judul}" masih tersedia (${selectedBuku.jumlahTersedia} eksemplar). Reservasi hanya untuk buku yang sedang dipinjam semua.`,
      });
      return;
    }
    if (!anggotaInfo) {
      setMsg({
        type: 'error',
        text: 'Akun ini tidak terhubung ke data anggota sehingga tidak dapat mengajukan reservasi.',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/reservasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bukuId: selectedBuku.id }),
      });
      const json = await readJson<{ data?: PostReservasiData; message?: string }>(res);
      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal menyimpan reservasi.' });
        return;
      }

      const d = json.data;
      const newRow: ReservasiRow = {
        id: d.id,
        anggotaId: d.anggotaId,
        namaAnggota: anggotaInfo.nama,
        kategori: anggotaInfo.kategori,
        bukuId: d.bukuId,
        judulBuku: d.buku.judul,
        isbn: d.buku.isbn ?? selectedBuku.isbn,
        tanggalAjuan: d.tanggalAjuan,
        status: d.status,
      };

      setRows((prev) => [newRow, ...prev.filter((r) => r.id !== newRow.id)]);
      setAntrean((prev) => ({ ...prev, [String(newRow.id)]: posBaruSelected }));
      setAntreanPerBuku((prev) => ({
        ...prev,
        [String(newRow.bukuId)]: (prev[String(newRow.bukuId)] ?? 0) + 1,
      }));
      setBukuIdStr('');
      setTanggalReservasi(todayYmd());
      setPage(1);
      setMsg({
        type: 'success',
        text: `Reservasi buku "${newRow.judulBuku}" berhasil dicatat. Posisi antrean Anda: ke-${posBaruSelected}.`,
      });
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan jaringan saat mencatat reservasi.' });
    } finally {
      setBusy(false);
    }
  }

  async function ubahStatus(row: ReservasiRow, nextStatus: string) {
    if (nextStatus === row.status) return;
    setRowBusyId(row.id);
    setMsg(null);
    try {
      const res = await fetch(`/api/reservasi/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await readJson<{
        data?: { id: number; status: string; anggota: { id: number; nama: string }; buku: { id: number; judul: string } };
        message?: string;
      }>(res);
      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal memperbarui status reservasi.' });
        return;
      }
      const updated = json.data;
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id
            ? {
                ...r,
                status: updated.status,
                anggotaId: updated.anggota?.id ?? r.anggotaId,
                namaAnggota: updated.anggota?.nama ?? r.namaAnggota,
                bukuId: updated.buku?.id ?? r.bukuId,
                judulBuku: updated.buku?.judul ?? r.judulBuku,
              }
            : r,
        ),
      );
      setMsg({
        type: 'success',
        text: `Status reservasi "${row.judulBuku}" oleh ${row.namaAnggota} diperbarui menjadi ${statusLabel(nextStatus)}.`,
      });
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Gagal menghubungi server saat mengubah status reservasi.' });
    } finally {
      setRowBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        r.namaAnggota.toLowerCase().includes(needle) ||
        r.judulBuku.toLowerCase().includes(needle) ||
        r.isbn.toLowerCase().includes(needle) ||
        statusLabel(r.status).toLowerCase().includes(needle) ||
        r.status.toLowerCase().includes(needle)
      );
    });
  }, [rows, q, statusFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservasi Buku"
        breadcrumb="Reservasi Buku"
        subtitle={
          isPustakawan
            ? 'Kelola antrean reservasi buku dan perbarui status pengambilan buku oleh anggota.'
            : 'Ajukan reservasi untuk buku yang sedang dipinjam dan pantau posisi antrean Anda.'
        }
      />

      {msg ? (
        <div className="no-print">
          <AlertBox variant={msg.type}>{msg.text}</AlertBox>
        </div>
      ) : null}

      <section className="card no-print p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900">Form Reservasi Buku Baru</h2>
          <p className="mt-1 text-xs text-slate-500">
            {isPustakawan
              ? 'Informasi alur pengajuan dan pengecekan ketersediaan buku'
              : 'Pilih buku yang tidak tersedia untuk masuk ke dalam daftar antrean reservasi'}
          </p>
        </div>

        {!isPustakawan ? (
          <form onSubmit={onSubmit}>
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div>
                  <label className="label" htmlFor="rsv-buku">
                    Buku yang Direservasi (Judul / ISBN)
                  </label>
                  <SearchSelect
                    id="rsv-buku"
                    options={bukuOptions}
                    value={bukuIdStr}
                    onChange={(v) => {
                      setBukuIdStr(v);
                      setMsg(null);
                    }}
                    placeholder="Ketik judul buku atau ISBN (buku yang sedang dipinjam)..."
                    emptyText="Buku tidak ditemukan atau masih tersedia untuk dipinjam langsung."
                  />
                  {anggotaInfo ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Dipesan atas nama: <strong className="text-slate-700">{anggotaInfo.nama}</strong> ({anggotaInfo.identitas})
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="rsv-tanggal" className="label">
                    Tanggal Reservasi
                  </label>
                  <input
                    id="rsv-tanggal"
                    type="date"
                    value={tanggalReservasi}
                    onChange={(e) => setTanggalReservasi(e.target.value)}
                    className="input"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Sistem mencatat tanggal pengajuan secara otomatis saat reservasi disimpan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button type="submit" disabled={busy || !selectedBuku} className="btn-primary">
                    {busy ? 'Sedang diproses...' : 'Catat Reservasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBukuIdStr('');
                      setTanggalReservasi(todayYmd());
                      setMsg(null);
                    }}
                    className="btn-outline"
                  >
                    Reset Form
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <p className="label">Status Antrean Terdeteksi</p>
                <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-4">
                  {selectedBuku ? (
                    selectedBuku.jumlahTersedia === 0 ? (
                      <>
                        <p className="text-sm font-bold text-[#0868CE]">
                          Buku sedang dipinjam - Antrean ke-{posBaruSelected}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-600">
                          Saat ini terdapat {antreanPerBuku[String(selectedBuku.id)] ?? 0} anggota lain dalam
                          antrean menunggu untuk buku ini.
                        </p>
                      </>
                    ) : (
                      <p className="text-xs font-medium text-amber-700">
                        Buku ini masih memiliki {selectedBuku.jumlahTersedia} eksemplar tersedia sehingga
                        tidak dapat direservasi.
                      </p>
                    )
                  ) : (
                    <p className="text-xs text-slate-500">
                      Pilih buku yang seluruh eksemplarnya sedang dipinjam untuk melihat estimasi posisi
                      antrean Anda.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-4 text-xs leading-relaxed text-slate-700 lg:col-span-7">
              <p className="font-semibold text-slate-800">Alur Pengajuan Reservasi</p>
              <p className="mt-1.5">
                Pengajuan reservasi baru dilakukan oleh anggota (mahasiswa/dosen) dari akun masing-masing
                saat buku sedang tidak tersedia. Sebagai pustakawan, Anda dapat memantau seluruh antrean,
                mengubah status menjadi <strong>Siap Diambil</strong> saat buku tersedia, hingga{' '}
                <strong>Selesai</strong> atau <strong>Dibatalkan</strong> melalui tabel di bawah.
              </p>
            </div>
            <div className="lg:col-span-5">
              <label className="label" htmlFor="rsv-cek">
                Cek Ketersediaan Buku
              </label>
              <SearchSelect
                id="rsv-cek"
                options={cekBukuOptions}
                value={cekBukuIdStr}
                onChange={setCekBukuIdStr}
                placeholder="Pilih buku untuk melihat stok & antrean..."
              />
              {cekBuku ? (
                <p className="mt-2 text-xs text-slate-600">
                  Tersedia: <strong>{cekBuku.jumlahTersedia}</strong> dari {cekBuku.jumlahEksemplar} eksemplar ·
                  Antrean menunggu:{' '}
                  <strong>
                    {rows.filter((r) => r.bukuId === cekBuku.id && r.status === 'MENUNGGU').length}
                  </strong>
                </p>
              ) : null}
            </div>
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Reservasi Buku</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isPustakawan
              ? 'Seluruh pengajuan reservasi anggota beserta status antreannya'
              : 'Daftar reservasi buku yang pernah Anda ajukan'}
          </p>
        </div>

        <div className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12">
          <div className="md:col-span-7">
            <label htmlFor="lrsv-q" className="label">
              Pencarian
            </label>
            <input
              id="lrsv-q"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="input"
              placeholder="Cari nama, judul buku, atau status reservasi..."
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="lrsv-status" className="label">
              Status Reservasi
            </label>
            <select
              id="lrsv-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">Semua Status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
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
                <th>Judul Buku</th>
                <th>Tgl Reservasi</th>
                <th>Posisi Antrean</th>
                <th>Estimasi Tersedia</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada data reservasi yang sesuai.
                  </td>
                </tr>
              ) : (
                pageItems.map((r) => {
                  const pos = posisiOf(r);
                  const estimasi = estimasiAwal[String(r.bukuId)];
                  return (
                    <tr key={r.id}>
                      <td className="font-semibold text-slate-800">{r.namaAnggota}</td>
                      <td className="text-xs">{statusLabel(r.kategori)}</td>
                      <td className="max-w-[220px] text-xs font-medium text-slate-700">
                        <span className="line-clamp-1 font-semibold text-slate-800">{r.judulBuku}</span>
                        <span className="font-mono text-[11px] text-slate-400">ISBN {r.isbn}</span>
                      </td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalAjuan)}</td>
                      <td className="text-xs font-semibold text-slate-700">
                        {pos !== null ? (
                          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-sky-50 px-2 text-[#0868CE]">
                            {pos}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-600">
                        {estimasi ? fmtDate(estimasi) : '-'}
                      </td>
                      <td>
                        <Badge status={r.status} />
                      </td>
                      <td>
                        {isPustakawan ? (
                          <select
                            aria-label={`Ubah status reservasi ${r.judulBuku}`}
                            value={r.status}
                            disabled={rowBusyId === r.id}
                            onChange={(e) => void ubahStatus(r, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#0868CE]"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {statusLabel(s)}
                              </option>
                            ))}
                          </select>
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
          itemLabel="reservasi"
        />
      </section>
    </div>
  );
}

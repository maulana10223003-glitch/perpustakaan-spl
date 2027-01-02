'use client';

import { useCallback, useMemo, useState } from 'react';
import { fmtDate, readJson, rupiah, statusLabel } from '@/lib/format';
import { flattenRiwayatPeminjaman, loanGroup, type RiwayatPeminjamanApi } from '@/lib/loan-rows';
import type { ItemRowDto } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';

const PAGE_SIZE = 5;

export function RiwayatClient({
  initialRows,
  isPustakawan,
}: {
  initialRows: ItemRowDto[];
  isPustakawan: boolean;
}) {
  const [rows, setRows] = useState<ItemRowDto[]>(initialRows);
  const [qDraft, setQDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('');
  const [applied, setApplied] = useState({ q: '', status: '' });
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const applyFilter = useCallback(
    async (q: string, status: string) => {
      setBusy(true);
      setMsg(null);
      try {
        const res = await fetch('/api/riwayat?page=1&pageSize=100');
        const json = await readJson<{ data?: RiwayatPeminjamanApi[]; message?: string }>(res);
        if (!res.ok || !json.data) {
          setMsg(json.message ?? 'Gagal mengambil data riwayat peminjaman.');
          setApplied({ q, status });
          setPage(1);
          return;
        }

        const identitasMap = new Map<number, string>();
        for (const r of rows) identitasMap.set(r.anggotaId, r.identitas);
        for (const r of initialRows) identitasMap.set(r.anggotaId, r.identitas);

        if (isPustakawan) {
          try {
            const agRes = await fetch('/api/anggota?page=1&pageSize=100');
            const agJson = await readJson<{
              data?: { id: number; identitas: string | null }[];
            }>(agRes);
            if (agRes.ok && agJson.data) {
              for (const a of agJson.data) {
                if (a.identitas) identitasMap.set(a.id, a.identitas);
              }
            }
          } catch {
            // Gunakan identitas dari data awal bila endpoint anggota tidak dapat dihubungi.
          }
        }

        setRows(flattenRiwayatPeminjaman(json.data, identitasMap));
        setApplied({ q, status });
        setPage(1);
      } catch {
        setMsg('Terjadi kesalahan jaringan saat mengambil riwayat.');
        setApplied({ q, status });
      } finally {
        setBusy(false);
      }
    },
    [initialRows, isPustakawan, rows],
  );

  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const filtered = useMemo(() => {
    const needle = applied.q.trim().toLowerCase();
    return rows.filter((r) => {
      const group = loanGroup(r);
      if (applied.status === 'Selesai' && group !== 'Selesai') return false;
      if (applied.status === 'Aktif' && group !== 'Aktif') return false;
      if (applied.status === 'Terlambat' && group !== 'Terlambat') return false;
      if (!needle) return true;
      return (
        r.namaAnggota.toLowerCase().includes(needle) ||
        r.judulBuku.toLowerCase().includes(needle) ||
        r.identitas.toLowerCase().includes(needle) ||
        r.kodeEksemplar.toLowerCase().includes(needle) ||
        group.toLowerCase().includes(needle) ||
        statusLabel(r.status).toLowerCase().includes(needle)
      );
    });
  }, [rows, applied]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Peminjaman"
        breadcrumb="Riwayat Peminjaman"
        subtitle={
          isPustakawan
            ? 'Menampilkan rekapan seluruh aktivitas peminjaman buku perpustakaan.'
            : 'Menampilkan rekapan seluruh aktivitas peminjaman buku Anda.'
        }
      />

      {msg ? (
        <div className="no-print">
          <AlertBox variant="error">{msg}</AlertBox>
        </div>
      ) : null}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Riwayat Peminjaman</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isPustakawan
              ? 'Menampilkan rekapan seluruh aktivitas peminjaman buku perpustakaan.'
              : 'Riwayat lengkap peminjaman buku milik Anda beserta denda dan tanggal kembali.'}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void applyFilter(qDraft, statusDraft);
          }}
          className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12"
        >
          <div className="md:col-span-7">
            <label htmlFor="rwt-q" className="label">
              Pencarian
            </label>
            <input
              id="rwt-q"
              type="search"
              value={qDraft}
              onChange={(e) => setQDraft(e.target.value)}
              className="input"
              placeholder="Cari nama, judul buku, atau status..."
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="rwt-status" className="label">
              Status
            </label>
            <select
              id="rwt-status"
              value={statusDraft}
              onChange={(e) => setStatusDraft(e.target.value)}
              className="input"
            >
              <option value="">Semua Status</option>
              <option value="Selesai">Selesai</option>
              <option value="Aktif">Aktif</option>
              <option value="Terlambat">Terlambat</option>
            </select>
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <button type="submit" disabled={busy} className="btn-primary flex-1 px-3">
              {busy ? 'Memproses...' : 'Terapkan Filter'}
            </button>
            <button
              type="button"
              onClick={() => {
                setQDraft('');
                setStatusDraft('');
                setApplied({ q: '', status: '' });
                setPage(1);
              }}
              className="btn-outline px-3"
            >
              Reset Filter
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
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
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada riwayat peminjaman yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((r) => {
                  const group = loanGroup(r);
                  const badgeStatus =
                    group === 'Selesai'
                      ? 'KEMBALI'
                      : group === 'Terlambat'
                        ? 'TERLAMBAT'
                        : r.status;
                  const badgeLabel =
                    group === 'Selesai'
                      ? 'Selesai'
                      : group === 'Terlambat'
                        ? 'Terlambat'
                        : statusLabel(r.status);
                  return (
                    <tr key={r.itemId}>
                      <td className="font-semibold text-slate-800">{r.namaAnggota}</td>
                      <td className="text-xs">{statusLabel(r.kategori)}</td>
                      <td className="font-mono text-xs">{r.identitas}</td>
                      <td className="font-mono text-xs font-semibold text-slate-700">{r.kodeEksemplar}</td>
                      <td className="max-w-[220px] text-xs font-medium text-slate-700">
                        <span className="line-clamp-2">{r.judulBuku}</span>
                      </td>
                      <td className="whitespace-nowrap text-xs">{fmtDate(r.tanggalPinjam)}</td>
                      <td className="whitespace-nowrap text-xs">
                        {r.tanggalKembali ? (
                          fmtDate(r.tanggalKembali)
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-xs font-semibold text-slate-700">
                        {rupiah(r.dendaNominal)}
                      </td>
                      <td>
                        <Badge status={badgeStatus} label={badgeLabel} />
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
          itemLabel="riwayat"
        />
      </section>
    </div>
  );
}

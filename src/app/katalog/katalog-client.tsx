'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { readJson } from '@/lib/format';
import type { BukuDto } from '@/types/domain';
import { AlertBox, Badge, PageHeader } from '@/components/ui';
import { Pagination } from '@/components/pagination';
import { CariIcon, PlusIcon } from '@/components/icons';

const PAGE_SIZE = 5;

export function KatalogClient({
  initialData,
  canManage,
  initialQuery,
}: {
  initialData: BukuDto[];
  canManage: boolean;
  initialQuery: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<BukuDto[]>(initialData);
  const [isbn, setIsbn] = useState('');
  const [judul, setJudul] = useState('');
  const [pengarang, setPengarang] = useState('');
  const [penerbit, setPenerbit] = useState('');
  const [tahun, setTahun] = useState('');
  const [jumlahAwal, setJumlahAwal] = useState('1');
  const [lokasiRak, setLokasiRak] = useState('');

  const [qDraft, setQDraft] = useState(initialQuery);
  const [appliedQ, setAppliedQ] = useState(initialQuery);
  const [availFilter, setAvailFilter] = useState('');

  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const [prevInitial, setPrevInitial] = useState(initialData);
  if (prevInitial !== initialData) {
    setPrevInitial(initialData);
    setRows(initialData);
  }

  const fetchBuku = useCallback(
    async (q: string) => {
      setSearchBusy(true);
      setMsg(null);
      try {
        const params = new URLSearchParams({ page: '1', pageSize: '100' });
        if (q.trim()) params.set('q', q.trim());
        const res = await fetch(`/api/buku?${params.toString()}`);
        const json = await readJson<{ data?: BukuDto[]; message?: string }>(res);
        if (!res.ok || !json.data) {
          setMsg({ type: 'error', text: json.message ?? 'Gagal mengambil data katalog buku.' });
          return;
        }
        setRows(json.data.map((b) => ({ ...b, jumlahTersedia: b.jumlahTersedia ?? 0 })));
        setAppliedQ(q.trim());
        setPage(1);
      } catch {
        setMsg({ type: 'error', text: 'Gagal menghubungi server katalog.' });
      } finally {
        setSearchBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!initialQuery.trim()) return;
    const timer = setTimeout(() => {
      void fetchBuku(initialQuery);
    }, 0);
    return () => clearTimeout(timer);
  }, [initialQuery, fetchBuku]);

  function resetForm() {
    setIsbn('');
    setJudul('');
    setPengarang('');
    setPenerbit('');
    setTahun('');
    setJumlahAwal('1');
    setLokasiRak('');
  }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    try {
      const payload: Record<string, unknown> = {
        isbn: isbn.trim(),
        judul: judul.trim(),
        pengarang: pengarang
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (penerbit.trim()) payload.penerbit = penerbit.trim();
      if (tahun.trim()) payload.tahun = Number(tahun);

      const res = await fetch('/api/buku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await readJson<{
        data?: Omit<BukuDto, 'jumlahTersedia'> & { jumlahTersedia?: number };
        message?: string;
      }>(res);

      if (!res.ok || !json.data) {
        setMsg({ type: 'error', text: json.message ?? 'Gagal menambahkan buku baru.' });
        return;
      }

      const bukuId = json.data.id;
      const targetCount = Math.max(0, Math.min(100, Number(jumlahAwal) || 0));
      let createdCount = 0;
      let availableCount = 0;
      let eksemplarWarning = false;

      for (let i = 0; i < targetCount; i += 1) {
        const eksRes = await fetch('/api/eksemplar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bukuId,
            ...(lokasiRak.trim() ? { lokasiRak: lokasiRak.trim() } : {}),
          }),
        });
        if (eksRes.ok) {
          createdCount += 1;
          const eksJson = await readJson<{ data?: { status?: string } }>(eksRes);
          if (eksJson.data?.status === 'TERSEDIA' || !eksJson.data?.status) availableCount += 1;
        } else {
          eksemplarWarning = true;
        }
      }

      const newRow: BukuDto = {
        ...json.data,
        jumlahEksemplar: createdCount,
        jumlahTersedia: availableCount,
      };

      setRows((prev) =>
        [...prev.filter((r) => r.id !== newRow.id), newRow].sort((a, b) =>
          a.judul.localeCompare(b.judul),
        ),
      );
      resetForm();

      if (eksemplarWarning) {
        setMsg({
          type: 'info',
          text: `Buku "${newRow.judul}" tersimpan, namun sebagian eksemplar gagal ditambahkan (${createdCount} berhasil).`,
        });
      } else {
        setMsg({
          type: 'success',
          text: `Buku "${newRow.judul}" berhasil ditambahkan dengan ${createdCount} eksemplar.`,
        });
      }
      router.refresh();
    } catch {
      setMsg({ type: 'error', text: 'Terjadi kesalahan saat menambahkan buku.' });
    } finally {
      setBusy(false);
    }
  }

  function resetFilter() {
    setQDraft('');
    setAppliedQ('');
    setAvailFilter('');
    setRows(initialData);
    setPage(1);
    setMsg(null);
    router.refresh();
  }

  const filtered = useMemo(() => {
    const q = appliedQ.toLowerCase();
    return rows.filter((b) => {
      if (availFilter === 'TERSEDIA' && b.jumlahTersedia === 0) return false;
      if (availFilter === 'HABIS' && b.jumlahTersedia > 0) return false;
      if (!q) return true;
      return (
        b.judul.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        (b.penerbit ? b.penerbit.toLowerCase().includes(q) : false) ||
        b.pengarang.some((p) => p.nama.toLowerCase().includes(q))
      );
    });
  }, [rows, appliedQ, availFilter]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Katalog Buku & Eksemplar"
        breadcrumb="Katalog Buku & Eksemplar"
        subtitle={
          canManage
            ? 'Kelola data buku, pengarang, dan eksemplar fisik perpustakaan.'
            : 'Cari dan lihat ketersediaan buku perpustakaan.'
        }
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

      {canManage ? (
        <section className="card no-print p-6">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <h2 className="text-base font-bold text-slate-900">Tambah Buku Baru</h2>
            <p className="mt-1 text-xs text-slate-500">
              Input metadata buku beserta jumlah eksemplar fisik awal ke dalam katalog
            </p>
          </div>

          <form onSubmit={onCreate} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <label htmlFor="bku-isbn" className="label">
                  ISBN
                </label>
                <input
                  id="bku-isbn"
                  type="text"
                  required
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  className="input"
                  placeholder="Contoh: 978-602-1234-56-7"
                />
              </div>
              <div>
                <label htmlFor="bku-judul" className="label">
                  Judul Buku
                </label>
                <input
                  id="bku-judul"
                  type="text"
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  className="input"
                  placeholder="Masukkan judul lengkap buku"
                />
              </div>
              <div>
                <label htmlFor="bku-pengarang" className="label">
                  Pengarang <span className="font-normal text-slate-400">(pisah koma)</span>
                </label>
                <input
                  id="bku-pengarang"
                  type="text"
                  value={pengarang}
                  onChange={(e) => setPengarang(e.target.value)}
                  className="input"
                  placeholder="Nama lengkap penulis"
                />
              </div>
              <div>
                <label htmlFor="bku-penerbit" className="label">
                  Penerbit
                </label>
                <input
                  id="bku-penerbit"
                  type="text"
                  value={penerbit}
                  onChange={(e) => setPenerbit(e.target.value)}
                  className="input"
                  placeholder="Penerbit buku"
                />
              </div>
              <div>
                <label htmlFor="bku-tahun" className="label">
                  Tahun Terbit
                </label>
                <input
                  id="bku-tahun"
                  type="number"
                  min={0}
                  max={3000}
                  value={tahun}
                  onChange={(e) => setTahun(e.target.value)}
                  className="input"
                  placeholder="Contoh: 2023"
                />
              </div>
              <div>
                <label htmlFor="bku-jumlah" className="label">
                  Jumlah Eksemplar Awal
                </label>
                <input
                  id="bku-jumlah"
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={jumlahAwal}
                  onChange={(e) => setJumlahAwal(e.target.value)}
                  placeholder="Contoh: 12"
                  className="input"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-4 border-t border-slate-100 pt-4">
              <div className="w-full sm:w-64">
                <label htmlFor="bku-rak" className="label">
                  Lokasi Rak <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="bku-rak"
                  type="text"
                  value={lokasiRak}
                  onChange={(e) => setLokasiRak(e.target.value)}
                  className="input"
                  placeholder="Rak A-01"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary">
                <PlusIcon className="h-4 w-4" />
                {busy ? 'Sedang diproses...' : 'Tambah Buku'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Daftar Buku &amp; Eksemplar</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ketersediaan eksemplar fisik ditampilkan dalam format Tersedia / Total
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchBuku(qDraft);
          }}
          className="no-print grid items-end gap-4 border-b border-slate-100 px-6 py-4 md:grid-cols-12"
        >
          <div className="md:col-span-6">
            <label htmlFor="ktg-q" className="label">
              Pencarian
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <CariIcon className="h-4 w-4" />
              </span>
              <input
                id="ktg-q"
                type="search"
                value={qDraft}
                onChange={(e) => setQDraft(e.target.value)}
                className="input pl-10"
                placeholder="Cari judul, pengarang, ISBN atau subjek..."
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="ktg-avail" className="label">
              Ketersediaan
            </label>
            <select
              id="ktg-avail"
              value={availFilter}
              onChange={(e) => {
                setAvailFilter(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">Semua Ketersediaan</option>
              <option value="TERSEDIA">Tersedia</option>
              <option value="HABIS">Sedang Dipinjam Semua</option>
            </select>
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <button type="submit" disabled={searchBusy} className="btn-primary flex-1 px-3">
              <CariIcon className="h-4 w-4" />
              {searchBusy ? 'Mencari...' : 'Cari'}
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
                <th>ISBN</th>
                <th>Judul Buku</th>
                <th>Pengarang</th>
                <th>Penerbit</th>
                <th>Tahun</th>
                <th>Eksemplar (Tersedia / Total)</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Tidak ada buku yang cocok dengan pencarian atau filter.
                  </td>
                </tr>
              ) : (
                pageItems.map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap font-mono text-xs text-slate-600">{b.isbn}</td>
                    <td className="max-w-[260px] font-semibold text-slate-800">
                      <Link href={`/katalog/${b.id}`} className="hover:text-[#0868CE] hover:underline">
                        {b.judul}
                      </Link>
                    </td>
                    <td className="max-w-[180px] text-xs text-slate-600">
                      {b.pengarang.length > 0 ? b.pengarang.map((p) => p.nama).join(', ') : '-'}
                    </td>
                    <td className="text-xs text-slate-600">{b.penerbit ?? '-'}</td>
                    <td className="text-xs text-slate-600">{b.tahun ?? '-'}</td>
                    <td>
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {b.jumlahTersedia}/{b.jumlahEksemplar}
                        </span>
                        {b.jumlahTersedia > 0 ? (
                          <Badge status="TERSEDIA" />
                        ) : (
                          <Badge status="DIPINJAM" label="Dipinjam" />
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/katalog/${b.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Detail
                        </Link>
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
          itemLabel="judul buku"
        />
      </section>
    </div>
  );
}

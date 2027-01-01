import Link from "next/link";

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(value);
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    AKTIF: "bg-emerald-100 text-emerald-800",
    NONAKTIF: "bg-slate-200 text-slate-700",
    BLOKIR: "bg-red-100 text-red-800",
    DIPINJAM: "bg-amber-100 text-amber-800",
    DIPERPANJANG: "bg-sky-100 text-sky-800",
    DIKEMBALIKAN: "bg-emerald-100 text-emerald-800",
    TERLAMBAT: "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-slate-100 text-slate-700";
}

export default async function AnggotaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["PUSTAKAWAN"]);
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const anggota = await prisma.anggota.findUnique({
    where: { id },
    select: {
      id: true,
      nama: true,
      kategori: true,
      email: true,
      status: true,
      aturanPeminjamanId: true,
      aturanPeminjaman: {
        select: {
          id: true,
          kategori: true,
          maxBuku: true,
          lamaPinjamHari: true,
          maxPerpanjangan: true,
          tarifDendaPerHari: true,
        },
      },
      mahasiswa: { select: { nim: true } },
      dosen: { select: { nidn: true } },
      peminjaman: {
        orderBy: { tanggalPinjam: "desc" },
        take: 10,
        select: {
          id: true,
          tanggalPinjam: true,
          itemPeminjaman: {
            select: {
              id: true,
              status: true,
              jatuhTempo: true,
              eksemplar: { select: { id: true, buku: { select: { judul: true } } } },
            },
          },
        },
      },
      _count: {
        select: {
          peminjaman: {
            where: { itemPeminjaman: { some: { status: { in: ["DIPINJAM", "DIPERPANJANG"] } } } },
          },
          reservasi: { where: { status: "MENUNGGU" } },
        },
      },
    },
  });

  if (!anggota) notFound();

  const identitas = anggota.mahasiswa?.nim ?? anggota.dosen?.nidn ?? "-";

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Inti / Anggota</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Detail Anggota</h1>
            <p className="mt-2 text-sm text-slate-600">
              Profil anggota dan ringkasan pinjaman aktif (FR-AGT-03).
            </p>
          </div>
          <Link
            href="/anggota"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100"
          >
            Kembali
          </Link>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Nama</p>
              <p className="mt-1 text-base font-semibold text-slate-900">{anggota.nama}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</p>
              <p className="mt-1">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(anggota.status)}`}
                >
                  {anggota.status}
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Kategori</p>
              <p className="mt-1 text-sm text-slate-800">{anggota.kategori}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {anggota.kategori === "MAHASISWA" ? "NIM" : "NIDN"}
              </p>
              <p className="mt-1 text-sm text-slate-800">{identitas}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</p>
              <p className="mt-1 text-sm text-slate-800">{anggota.email ?? "-"}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">ID Anggota</p>
              <p className="mt-1 text-sm text-slate-800">{anggota.id}</p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pinjaman Aktif</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{anggota._count.peminjaman}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Reservasi Menunggu</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{anggota._count.reservasi}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Aturan Peminjaman</p>
            <p className="mt-2 text-sm text-slate-800">
              {anggota.aturanPeminjaman.kategori} · maks {anggota.aturanPeminjaman.maxBuku} buku ·{" "}
              {anggota.aturanPeminjaman.lamaPinjamHari} hari
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Max perpanjangan {anggota.aturanPeminjaman.maxPerpanjangan}x · denda{" "}
              {formatRupiah(anggota.aturanPeminjaman.tarifDendaPerHari)}/hari
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Riwayat Peminjaman Terbaru</h2>
          <p className="mt-1 text-sm text-slate-600">Maksimal 10 transaksi terakhir.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Tanggal Pinjam</th>
                  <th className="px-3 py-2 font-medium">Item / Buku</th>
                  <th className="px-3 py-2 font-medium">Jatuh Tempo</th>
                  <th className="px-3 py-2 font-medium">Status Item</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {anggota.peminjaman.length === 0 ? (
                  <tr>
                    <td className="px-3 py-4 text-slate-500" colSpan={5}>
                      Belum ada transaksi peminjaman.
                    </td>
                  </tr>
                ) : (
                  anggota.peminjaman.flatMap((p) => {
                    if (p.itemPeminjaman.length === 0) {
                      return [
                        <tr key={`p-${p.id}`}>
                          <td className="px-3 py-3">{p.id}</td>
                          <td className="px-3 py-3">{formatDate(p.tanggalPinjam)}</td>
                          <td className="px-3 py-3 text-slate-500">-</td>
                          <td className="px-3 py-3 text-slate-500">-</td>
                          <td className="px-3 py-3 text-slate-500">-</td>
                        </tr>,
                      ];
                    }
                    return p.itemPeminjaman.map((item) => (
                      <tr key={`i-${item.id}`}>
                        <td className="px-3 py-3">{p.id}</td>
                        <td className="px-3 py-3">{formatDate(p.tanggalPinjam)}</td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">{item.eksemplar.buku.judul}</div>
                          <div className="text-xs text-slate-500">Eksemplar: {item.eksemplar.id}</div>
                        </td>
                        <td className="px-3 py-3">{formatDate(item.jatuhTempo)}</td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(item.status)}`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ));
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

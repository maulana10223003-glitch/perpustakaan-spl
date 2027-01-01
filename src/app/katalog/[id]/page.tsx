import Link from "next/link";

// Halaman butuh sesi login -> render saat request (Next.js 16 Cache Components).
export const instant = false;

import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { EksemplarManager } from "./eksemplar-manager";

function badge(status: string) {
  const map: Record<string, string> = {
    TERSEDIA: "bg-emerald-100 text-emerald-800",
    DIPINJAM: "bg-amber-100 text-amber-800",
    DIPESAN: "bg-sky-100 text-sky-800",
    RUSAK: "bg-red-100 text-red-800",
    HILANG: "bg-slate-200 text-slate-700",
    BAIK: "bg-emerald-100 text-emerald-800",
    RUSAK_RINGAN: "bg-amber-100 text-amber-800",
    RUSAK_BERAT: "bg-red-100 text-red-800",
  };
  return map[status] ?? "bg-slate-100 text-slate-700";
}

export default async function BukuDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const canManage = session.user.role === "PUSTAKAWAN";
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const buku = await prisma.buku.findUnique({
    where: { id },
    select: {
      id: true,
      isbn: true,
      judul: true,
      penerbit: true,
      tahun: true,
      pengarang: { select: { id: true, nama: true }, orderBy: { nama: "asc" } },
      eksemplar: {
        select: { id: true, lokasiRak: true, kondisi: true, status: true },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!buku) notFound();

  const jumlahTersedia = buku.eksemplar.filter((e) => e.status === "TERSEDIA").length;

  return (
    <main className="px-6 py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-sky-700">Inti / Katalog</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Detail Buku</h1>
            <p className="mt-2 text-sm text-slate-600">Informasi buku dan ketersediaan eksemplar (FR-KTG-02/03).</p>
          </div>
          <Link href="/katalog" className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
            Kembali
          </Link>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Judul</p>
              <p className="mt-1 text-base font-semibold text-slate-900">{buku.judul}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">ISBN</p>
              <p className="mt-1 text-sm text-slate-800">{buku.isbn}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pengarang</p>
              <p className="mt-1 text-sm text-slate-800">
                {buku.pengarang.length > 0 ? buku.pengarang.map((p) => p.nama).join(", ") : "-"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Penerbit / Tahun</p>
              <p className="mt-1 text-sm text-slate-800">
                {buku.penerbit ?? "-"} {buku.tahun ? `(${buku.tahun})` : ""}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Eksemplar</p>
              <p className="mt-1 text-sm text-slate-800">{buku.eksemplar.length}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Tersedia</p>
              <p className="mt-1 text-sm text-slate-800">{jumlahTersedia}</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Eksemplar</h2>
            <p className="mt-1 text-sm text-slate-600">
              Daftar eksemplar fisik buku ini. {canManage ? "Pustakawan dapat menambah/mengubah eksemplar." : ""}
            </p>
          </div>

          {canManage ? (
            <EksemplarManager
              bukuId={buku.id}
              initialItems={buku.eksemplar.map((e) => ({
                id: e.id,
                lokasiRak: e.lokasiRak,
                kondisi: e.kondisi,
                status: e.status,
              }))}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-medium">Kode Eksemplar</th>
                    <th className="px-3 py-2 font-medium">Lokasi Rak</th>
                    <th className="px-3 py-2 font-medium">Kondisi</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buku.eksemplar.length === 0 ? (
                    <tr>
                      <td className="px-3 py-4 text-slate-500" colSpan={4}>
                        Belum ada eksemplar.
                      </td>
                    </tr>
                  ) : (
                    buku.eksemplar.map((e) => (
                      <tr key={e.id}>
                        <td className="px-3 py-3 font-mono text-xs">{e.id}</td>
                        <td className="px-3 py-3">{e.lokasiRak ?? "-"}</td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge(e.kondisi)}`}>
                            {e.kondisi}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge(e.status)}`}>
                            {e.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

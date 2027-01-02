export type ApiError = { error?: string; message?: string };

export async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return { message: text } as T;
  }
}

const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PENUH = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const HARI_PENUH = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Format tanggal ringkas id-ID deterministik (UTC agar konsisten server & client): 29 Des 2026. */
export function fmtDate(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '-';
  return `${pad2(d.getUTCDate())} ${BULAN_SINGKAT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Format tanggal numerik dengan tanda hubung: 29-12-2026. */
export function fmtDateDash(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '-';
  return `${pad2(d.getUTCDate())}-${pad2(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

/** Format tanggal panjang untuk topbar (dihitung di server): Jumat, 2 Januari 2027. */
export function fmtLongDateLocal(d: Date): string {
  return `${HARI_PENUH[d.getDay()]}, ${d.getDate()} ${BULAN_PENUH[d.getMonth()]} ${d.getFullYear()}`;
}

export function nowMsUtc(): number {
  return Date.now();
}

/** Tanggal lokal hari ini dalam format YYYY-MM-DD untuk input type="date". */
export function todayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function shiftYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function addDaysIso(iso: string, days: number): string {
  const d = toDate(iso);
  if (!d) return '';
  return new Date(d.getTime() + days * 86_400_000).toISOString();
}

/** Selisih hari keterlambatan dengan perhitungan UTC midnight-to-midnight (sama seperti server). */
export function diffDaysLateUtc(
  jatuhTempoIso: string,
  tanggalKembaliYmd: string,
): number {
  const due = toDate(jatuhTempoIso);
  if (!due || !tanggalKembaliYmd) return 0;
  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const [y, m, d] = tanggalKembaliYmd.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const retUtc = Date.UTC(y, m - 1, d);
  return Math.max(0, Math.floor((retUtc - dueUtc) / 86_400_000));
}

export function rupiah(n: number): string {
  const neg = n < 0;
  const s = Math.abs(Math.round(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}Rp ${s}`;
}

export function initials(nama: string): string {
  const parts = nama
    .replace(/^(Dr\.|Drs\.|Prof\.)\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'TERSEDIA':
    case 'AKTIF':
    case 'LUNAS':
    case 'SELESAI':
    case 'BAIK':
    case 'KEMBALI':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
    case 'DIPINJAM':
    case 'SIAP_DIAMBIL':
      return 'bg-sky-50 text-sky-700 ring-sky-200';
    case 'DIPERPANJANG':
      return 'bg-indigo-50 text-indigo-700 ring-indigo-200';
    case 'MENUNGGU':
    case 'DIPESAN':
    case 'RUSAK_RINGAN':
      return 'bg-amber-50 text-amber-700 ring-amber-200';
    case 'BELUM_LUNAS':
    case 'TERLAMBAT':
    case 'BLOKIR':
    case 'RUSAK':
    case 'HILANG':
    case 'RUSAK_BERAT':
      return 'bg-red-50 text-red-700 ring-red-200';
    default:
      return 'bg-slate-100 text-slate-600 ring-slate-200';
  }
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    TERSEDIA: 'Tersedia',
    DIPINJAM: 'Dipinjam',
    DIPESAN: 'Dipesan',
    RUSAK: 'Rusak',
    HILANG: 'Hilang',
    AKTIF: 'Aktif',
    NONAKTIF: 'Nonaktif',
    BLOKIR: 'Blokir',
    DIPERPANJANG: 'Diperpanjang',
    KEMBALI: 'Kembali',
    BAIK: 'Baik',
    RUSAK_RINGAN: 'Rusak Ringan',
    RUSAK_BERAT: 'Rusak Berat',
    BELUM_LUNAS: 'Belum Lunas',
    LUNAS: 'Lunas',
    MENUNGGU: 'Menunggu',
    SIAP_DIAMBIL: 'Siap Diambil',
    DIBATALKAN: 'Dibatalkan',
    SELESAI: 'Selesai',
    TERLAMBAT: 'Terlambat',
    MAHASISWA: 'Mahasiswa',
    DOSEN: 'Dosen',
  };
  return map[status] ?? status;
}

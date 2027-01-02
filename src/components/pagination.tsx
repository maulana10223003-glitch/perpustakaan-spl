'use client';

export function Pagination({
  page,
  total,
  pageSize = 5,
  onPageChange,
  itemLabel = 'data',
}: {
  page: number;
  total: number;
  pageSize?: number;
  onPageChange: (next: number) => void;
  itemLabel?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = total === 0 ? 0 : Math.min(safePage * pageSize, total);

  const pages: number[] = [];
  const windowStart = Math.max(1, Math.min(safePage - 1, totalPages - 2));
  const windowEnd = Math.min(totalPages, windowStart + 2);
  for (let i = windowStart; i <= windowEnd; i += 1) pages.push(i);

  return (
    <div className="no-print flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row">
      <p className="text-xs text-slate-500">
        Menampilkan <span className="font-semibold text-slate-700">{start}</span>
        {'–'}
        <span className="font-semibold text-slate-700">{end}</span> dari{' '}
        <span className="font-semibold text-slate-700">{total}</span> {itemLabel}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Sebelumnya
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === safePage ? 'page' : undefined}
            className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition ${
              p === safePage
                ? 'bg-[#0868CE] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}

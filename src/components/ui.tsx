import Link from 'next/link';
import { statusBadgeClass, statusLabel } from '@/lib/format';

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  actions,
}: {
  title: string;
  subtitle?: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        {breadcrumb ? (
          <nav className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Link href="/" className="hover:text-[#0868CE]">
              Beranda
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-slate-600">{breadcrumb}</span>
          </nav>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Badge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusBadgeClass(status)}`}
    >
      {label ?? statusLabel(status)}
    </span>
  );
}

export function AlertBox({
  variant,
  children,
}: {
  variant: 'success' | 'error' | 'info' | 'warning';
  children: React.ReactNode;
}) {
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-red-200 bg-red-50 text-red-700',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  }[variant];
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${styles}`}
    >
      {children}
    </div>
  );
}

export function FeatureDisabledCard({ featureName }: { featureName: string }) {
  return (
    <div className="space-y-6">
      <PageHeader title={featureName} breadcrumb={featureName} />
      <div className="card p-8">
        <AlertBox variant="warning">
          <p className="font-semibold">Fitur {featureName} tidak aktif</p>
          <p className="mt-1 text-sm">
            Fitur ini tidak tersedia pada konfigurasi produk yang sedang berjalan.
          </p>
        </AlertBox>
      </div>
    </div>
  );
}

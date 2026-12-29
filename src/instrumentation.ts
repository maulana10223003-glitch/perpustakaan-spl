/**
 * Fail-fast saat server dinyalakan (FR-CFG-01).
 * Jika PRODUCT_CONFIG melanggar batasan model fitur, proses tidak boleh berjalan.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { loadProductConfig } = await import('./lib/config');
    loadProductConfig();
  }
}

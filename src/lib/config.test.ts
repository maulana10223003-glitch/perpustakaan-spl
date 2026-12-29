import { describe, expect, it } from 'vitest';
import {
  ConfigValidationError,
  FeatureDisabledError,
  loadProductConfig,
  requireFeature,
  validateProductConfig,
  withFeature,
  type ProductConfig,
} from './config';
import { ALL_FEATURES } from './features';

const base: ProductConfig = loadProductConfig('kampus-lite');

describe('FR-CFG-01: validasi konfigurasi produk (kontrak bersama §2.1–2.3)', () => {
  it('seluruh konfigurasi memakai 13 kunci fitur', () => {
    expect(ALL_FEATURES).toHaveLength(13);
    for (const env of ['kampus-lite', 'kampus-standar', 'kampus-pro']) {
      const cfg = loadProductConfig(env);
      expect(Object.keys(cfg.features).sort()).toEqual([...ALL_FEATURES].sort());
    }
  });

  it('ketiga konfigurasi bawaan valid', () => {
    for (const env of ['kampus-lite', 'kampus-standar', 'kampus-pro']) {
      expect(() => loadProductConfig(env)).not.toThrow();
      expect(validateProductConfig(loadProductConfig(env))).toEqual([]);
    }
  });

  it('C1: reservasi tanpa Notifikasi/kanal ditolak', () => {
    const cfg: ProductConfig = {
      ...base,
      features: {
        ...base.features,
        reservasi: true,
        notifikasi: false,
        notifikasiInApp: false,
        notifikasiEmail: false,
      },
    };
    expect(validateProductConfig(cfg).some((v) => v.startsWith('C1'))).toBe(true);
  });

  it('C1: reservasi dengan NotifikasiInApp diterima', () => {
    const cfg: ProductConfig = {
      ...base,
      features: { ...base.features, reservasi: true, notifikasi: true, notifikasiInApp: true },
    };
    expect(validateProductConfig(cfg)).toEqual([]);
  });

  it('C2: laporan tanpa riwayat ditolak', () => {
    const cfg: ProductConfig = {
      ...base,
      features: { ...base.features, laporan: true, riwayatPeminjaman: false },
    };
    expect(validateProductConfig(cfg).some((v) => v.startsWith('C2'))).toBe(true);
  });

  it('konsistensi grup OR: notifikasi true tanpa kanal ditolak, sebaliknya juga ditolak', () => {
    const tanpaKanal: ProductConfig = {
      ...base,
      features: { ...base.features, notifikasi: true },
    };
    expect(validateProductConfig(tanpaKanal).some((v) => v.startsWith('OR-NOTIFIKASI'))).toBe(true);

    const kanalTanpaInduk: ProductConfig = {
      ...base,
      features: { ...base.features, notifikasiInApp: true },
    };
    expect(validateProductConfig(kanalTanpaInduk).some((v) => v.startsWith('OR-NOTIFIKASI'))).toBe(
      true,
    );
  });

  it('fitur Inti tidak boleh dimatikan', () => {
    const cfg: ProductConfig = {
      ...base,
      features: { ...base.features, peminjaman: false },
    };
    expect(validateProductConfig(cfg).length).toBeGreaterThan(0);
  });

  it('konfigurasi tidak ditemukan melempar ConfigValidationError', () => {
    expect(() => loadProductConfig('tidak-ada')).toThrow(ConfigValidationError);
  });

  it('matrix kontrak: Standar aktifkan Reservasi, Pro aktifkan Laporan, email mati di semua produk', () => {
    const standar = loadProductConfig('kampus-standar');
    const pro = loadProductConfig('kampus-pro');
    expect(standar.features.reservasi).toBe(true);
    expect(standar.features.laporan).toBe(false);
    expect(pro.features.laporan).toBe(true);
    for (const cfg of [base, standar, pro]) {
      expect(cfg.features.notifikasiEmail).toBe(false);
    }
  });
});

describe('FR-CFG-02: guard fitur', () => {
  it('fitur nonaktif melempar FeatureDisabledError', () => {
    const lite = loadProductConfig('kampus-lite');
    expect(() => requireFeature('reservasi', lite)).toThrow(FeatureDisabledError);
  });

  it('handler berbungkus withFeature menjawab 404 saat fitur off', async () => {
    const previous = process.env.PRODUCT_CONFIG;
    process.env.PRODUCT_CONFIG = 'kampus-lite';
    const handler = withFeature('laporan', async () => Response.json({ ok: true }));
    const res = await handler();
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'FEATURE_DISABLED' });

    process.env.PRODUCT_CONFIG = 'kampus-pro';
    const resPro = await handler();
    expect(resPro.status).toBe(200);

    if (previous === undefined) delete process.env.PRODUCT_CONFIG;
    else process.env.PRODUCT_CONFIG = previous;
  });
});

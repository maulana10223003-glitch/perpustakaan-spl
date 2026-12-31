import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  ALL_FEATURES,
  CORE_FEATURES,
  CROSS_TREE_CONSTRAINTS,
  FEATURE_GROUPS,
  FEATURE_LABELS,
  type FeatureKey,
} from './features';

const featureShape = Object.fromEntries(
  ALL_FEATURES.map((key) => [key, z.boolean()]),
) as Record<FeatureKey, z.ZodBoolean>;

export const ProductConfigSchema = z.object({
  product: z.string().min(1),
  environment: z.string().regex(/^[a-z0-9-]+$/),
  features: z.object(featureShape).strict(),
});

export type ProductConfig = z.infer<typeof ProductConfigSchema>;

export class ConfigValidationError extends Error {
  readonly violations: string[];

  constructor(violations: string[]) {
    super(`Konfigurasi produk tidak valid:\n- ${violations.join('\n- ')}`);
    this.name = 'ConfigValidationError';
    this.violations = violations;
  }
}

export class FeatureDisabledError extends Error {
  readonly feature: FeatureKey;

  constructor(feature: FeatureKey, product: string) {
    super(`Fitur "${FEATURE_LABELS[feature]}" tidak aktif pada konfigurasi "${product}".`);
    this.name = 'FeatureDisabledError';
    this.feature = feature;
  }
}

/** Validasi murni: dipakai loader saat startup dan uji otomatis (FR-CFG-01). */
export function validateProductConfig(config: ProductConfig): string[] {
  const violations: string[] = [];

  for (const key of CORE_FEATURES) {
    if (!config.features[key]) {
      violations.push(`Fitur Inti "${FEATURE_LABELS[key]}" wajib aktif.`);
    }
  }

  for (const constraint of CROSS_TREE_CONSTRAINTS) {
    if (!constraint.check(config.features)) {
      violations.push(`${constraint.id}: ${constraint.rule} (${constraint.formula}).`);
    }
  }

  // Konsistensi grup OR notifikasi (kontrak bersama §2.2 butir 4).
  for (const group of FEATURE_GROUPS) {
    const turunanAktif = group.children.some((child) => config.features[child]);
    if (config.features[group.parent] !== turunanAktif) {
      violations.push(
        `${group.id}: "${FEATURE_LABELS[group.parent]}" harus bernilai true jika dan hanya jika ` +
          `salah satu dari ${group.children.map((c) => FEATURE_LABELS[c]).join(' atau ')} bernilai true.`,
      );
    }
  }

  return violations;
}

export function loadProductConfig(environment?: string): ProductConfig {
  const name = (environment ?? process.env.PRODUCT_CONFIG ?? 'kampus-lite').trim();

  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new ConfigValidationError([
      `Nama konfigurasi "${name}" tidak valid. Gunakan huruf kecil, angka, atau tanda hubung.`,
    ]);
  }

  const filePath = path.join(process.cwd(), 'config', `${name}.json`);

  if (!fs.existsSync(filePath)) {
    throw new ConfigValidationError([
      `File konfigurasi tidak ditemukan: config/${name}.json`,
    ]);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new ConfigValidationError([
      `Gagal membaca JSON config/${name}.json: ${(error as Error).message}`,
    ]);
  }

  const parsed = ProductConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigValidationError(
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }

  const violations = validateProductConfig(parsed.data);
  if (violations.length > 0) {
    throw new ConfigValidationError(violations);
  }

  return parsed.data;
}

export function getActiveFeatures(config: ProductConfig): FeatureKey[] {
  return ALL_FEATURES.filter((key) => config.features[key]);
}

/** Guard backend: fitur mati → 404, sesuai FR-CFG-02. */
export function requireFeature(feature: FeatureKey, config?: ProductConfig): ProductConfig {
  const active = config ?? loadProductConfig();
  if (!active.features[feature]) {
    throw new FeatureDisabledError(feature, active.product);
  }
  return active;
}

export function featureErrorResponse(error: unknown): Response | null {
  if (error instanceof FeatureDisabledError) {
    return Response.json(
      { error: 'FEATURE_DISABLED', message: error.message },
      { status: 404 },
    );
  }
  if (error instanceof ConfigValidationError) {
    return Response.json(
      { error: 'INVALID_PRODUCT_CONFIG', message: error.message, violations: error.violations },
      { status: 500 },
    );
  }
  return null;
}

/** Bungkus route handler agar otomatis menolak 404 saat fiturnya tidak dipilih. */
export function withFeature<F extends (...args: never[]) => Promise<Response>>(
  feature: FeatureKey,
  handler: F,
): F {
  return (async (...args: Parameters<F>) => {
    try {
      // Wajib dinamis: keputusan fitur bergantung pada PRODUCT_CONFIG runtime.
      // Tanpa ini, route bisa diprerender sebagai 404/200 saat build.
      if (process.env.NEXT_RUNTIME) {
        const { connection } = await import('next/server');
        await connection();
      }
      requireFeature(feature);
      return await handler(...args);
    } catch (error) {
      return featureErrorResponse(error) ?? Promise.reject(error);
    }
  }) as F;
}

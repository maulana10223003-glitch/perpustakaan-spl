import { connection } from 'next/server';
import { getActiveFeatures, loadProductConfig } from '@/lib/config';
import {
  CORE_FEATURES,
  CROSS_TREE_CONSTRAINTS,
  FEATURE_GROUPS,
  VARIABLE_FEATURES,
} from '@/lib/features';

/**
 * Bootstrap UI (FR-CFG-02).
 * Kontrak bersama §2.4: `product` (slug), `productName` (nama tampilan),
 * `features` (13 boolean), `featureGroups`, `constraints`.
 */
export async function GET() {
  try {
    // Pastikan konfigurasi dibaca saat request, bukan dibekukan saat build.
    await connection();
    const config = loadProductConfig();
    return Response.json({
      product: config.environment,
      productName: config.product,
      environment: config.environment,
      coreFeatures: CORE_FEATURES,
      variableFeatures: VARIABLE_FEATURES,
      activeFeatures: getActiveFeatures(config),
      features: config.features,
      featureGroups: FEATURE_GROUPS,
      constraints: CROSS_TREE_CONSTRAINTS.map(({ id, rule, formula }) => ({ id, rule, formula })),
    });
  } catch (error) {
    return Response.json(
      {
        error: 'INVALID_PRODUCT_CONFIG',
        message: (error as Error).message,
      },
      { status: 500 },
    );
  }
}

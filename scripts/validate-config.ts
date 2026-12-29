import fs from 'node:fs';
import path from 'node:path';
import { ConfigValidationError, loadProductConfig, validateProductConfig } from '../src/lib/config';

function main() {
  const target = process.argv[2];
  const configDir = path.join(process.cwd(), 'config');

  const files = target
    ? [`${target}.json`]
    : fs.readdirSync(configDir).filter((name) => name.endsWith('.json')).sort();

  let failed = false;

  for (const file of files) {
    const env = file.replace(/\.json$/, '');
    try {
      const config = loadProductConfig(env);
      const violations = validateProductConfig(config);
      if (violations.length) throw new ConfigValidationError(violations);
      const aktif = Object.values(config.features).filter(Boolean).length;
      console.log(`OK   ${env.padEnd(16)} ${config.product} (${aktif} fitur aktif)`);
    } catch (error) {
      failed = true;
      console.error(`FAIL ${env}: ${(error as Error).message}`);
    }
  }

  if (failed) process.exit(1);
  console.log(`\nSemua ${files.length} konfigurasi valid (FR-CFG-01).`);
}

main();

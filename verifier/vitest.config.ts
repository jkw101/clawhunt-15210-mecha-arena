import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const targetCoreDir =
  process.env.MECHA_TARGET_CORE_DIR || path.resolve(__dirname, '../solution/src/core');

export default defineConfig({
  resolve: {
    alias: {
      '@target-core': targetCoreDir,
    },
  },
  test: {
    include: ['tests/**/*.spec.ts'],
    environment: 'node',
    globals: false,
    testTimeout: 15000,
  },
});

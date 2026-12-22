import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/dm-localization',
  test: {
    name: 'zzz-dm-localization',
    watch: false,
    globals: true,
    // executor.spec.ts rewrites the committed locales, which other projects'
    // tests import while they run in parallel. CI checks those files instead.
    include: ['src/**/*.test.ts'],
    env: { NX_WORKSPACE_ROOT: resolve(import.meta.dirname, '../../..') },
  },
})

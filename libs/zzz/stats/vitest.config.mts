import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/stats',
  test: {
    name: 'zzz-stats',
    watch: false,
    globals: true,
    env: { NX_WORKSPACE_ROOT: resolve(import.meta.dirname, '../../..') },
  },
})

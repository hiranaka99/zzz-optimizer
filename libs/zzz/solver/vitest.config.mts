import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: import.meta.dirname,
  resolve: { tsconfigPaths: true },
  cacheDir: '../../../node_modules/.vite/libs/zzz/solver',
  test: { name: 'zzz-solver', environment: 'node', watch: false },
})

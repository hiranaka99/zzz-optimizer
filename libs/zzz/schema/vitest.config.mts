import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: import.meta.dirname,
  resolve: { tsconfigPaths: true },
  cacheDir: '../../../node_modules/.vite/libs/zzz/schema',
  test: {
    name: 'zzz-schema',
    environment: 'node',
    watch: false,
    globals: true,
  },
})

import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/disc-scanner',
  test: {
    name: 'zzz-disc-scanner',
    watch: false,
    globals: true,
    include: ['src/**/*.test.ts'],
  },
})

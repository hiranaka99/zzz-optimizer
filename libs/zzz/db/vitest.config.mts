import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/db',
  test: {
    watch: false,
    globals: true,
    environment: 'jsdom',
    coverage: {
      reportsDirectory: '../../../coverage/libs/zzz/db',
    },
  },
})

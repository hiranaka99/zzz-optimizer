import { defineConfig } from 'vitest/config'
import { zzzSearch } from '../../../tools/zzzSearch.mjs'

export default defineConfig({
  plugins: [zzzSearch()],
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/page-optimize',
  test: {
    name: 'zzz-page-optimize',
    watch: false,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['../formula-ui/src/test-setup.ts'],
    coverage: {
      reportsDirectory: '../../../coverage/libs/zzz/page-optimize',
    },
  },
})

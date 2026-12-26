import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/common/util',
  test: {
    watch: false,
    globals: true,
    coverage: { reportsDirectory: '../../../coverage/libs/common/util' },
  },
})

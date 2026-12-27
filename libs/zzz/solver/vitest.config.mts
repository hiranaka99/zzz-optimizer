import { defineConfig } from 'vitest/config'
import { zzzSearch } from '../../../tools/zzzSearch.mjs'

export default defineConfig({
  root: import.meta.dirname,
  resolve: { tsconfigPaths: true },
  plugins: [zzzSearch(process.env['ZZZ_WASM'] === '1')],
  cacheDir: '../../../node_modules/.vite/libs/zzz/solver',
  test: { name: 'zzz-solver', watch: false },
})

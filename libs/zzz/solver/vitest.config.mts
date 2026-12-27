import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    tsconfigPaths: true,
    // Replay the original suite separately. In differential tests the default
    // must always remain the TypeScript oracle.
    alias:
      process.env['ZZZ_WASM'] === 'only'
        ? {
            '@genshin-optimizer/zzz/solver/backend': resolve(
              import.meta.dirname,
              'src/wasm/backend.mts'
            ),
          }
        : undefined,
  },
  cacheDir: '../../../node_modules/.vite/libs/zzz/solver',
  test: { name: 'zzz-solver', watch: false },
})

import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

export const crate = resolve(import.meta.dirname, '../libs/zzz/solver/wasm')
const target = 'wasm32-unknown-unknown'

export function buildSearch(dir = join(crate, 'target')) {
  // Running in the crate selects both the pinned toolchain and SIMD flags.
  execFileSync(
    'cargo',
    ['build', '--locked', '--release', '--target', target, '--target-dir', dir],
    { cwd: crate, stdio: 'inherit' }
  )
  return join(dir, target, 'release/zzz_search.wasm')
}

// Keep Cargo out of config discovery, including Nx project graph creation.
// Vite and Vitest need the binary before they resolve the coordinator's URL.
export function zzzSearch(compare = false): Plugin {
  const typescript = process.env['ZZZ_WASM'] === '0'
  return {
    name: 'zzz-search',
    config() {
      // Differential tests explicitly create a second, Rust-backed solver.
      if (!typescript && !compare) return undefined
      return {
        resolve: {
          alias: {
            '@genshin-optimizer/zzz/solver/backend': resolve(
              crate,
              '../src/typescript.mts'
            ),
          },
        },
      }
    },
    buildStart() {
      if (!typescript) buildSearch()
    },
  }
}

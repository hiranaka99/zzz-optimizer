import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Use the crate's rust-toolchain.toml and .cargo/config.toml on every host.
const cwd = resolve(import.meta.dirname, '../../libs/zzz/solver/wasm')
const target = 'wasm32-unknown-unknown'
function build(dir) {
  execFileSync(
    'cargo',
    ['build', '--locked', '--release', '--target', target, '--target-dir', dir],
    { cwd, stdio: 'inherit' }
  )
  return readFileSync(join(dir, target, 'release/zzz_search.wasm'))
}

execFileSync('rustc', ['--version'], { cwd, stdio: 'inherit' })
const dir = join(cwd, 'target')
const binary = build(dir)
const clean = mkdtempSync(join(dir, 'rebuild-'))
try {
  assert(binary.equals(build(clean)), 'Release builds differ')
  console.log(
    'Reproducible zzz_search.wasm SHA-256',
    createHash('sha256').update(binary).digest('hex')
  )
} finally {
  rmSync(clean, { recursive: true, force: true })
}

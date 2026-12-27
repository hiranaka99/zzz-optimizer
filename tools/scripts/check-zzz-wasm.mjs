import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { buildSearch, crate } from '../zzzSearch.mts'

execFileSync('rustc', ['--version'], { cwd: crate, stdio: 'inherit' })
const dir = join(crate, 'target')
const binary = readFileSync(buildSearch(dir))
const clean = mkdtempSync(join(dir, 'rebuild-'))
try {
  assert(
    binary.equals(readFileSync(buildSearch(clean))),
    'Release builds differ'
  )
  console.log(
    'Reproducible zzz_search.wasm SHA-256',
    createHash('sha256').update(binary).digest('hex')
  )
} finally {
  rmSync(clean, { recursive: true, force: true })
}

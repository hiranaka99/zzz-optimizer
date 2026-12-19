import assert from 'node:assert/strict'
import test from 'node:test'
import { findUpdate } from './update-hakushin.mjs'

const pinned = 'a'.repeat(40)
const next = 'b'.repeat(40)
const fix = 'c'.repeat(40)
const source = "const VERSION = '1.9'\n"
const current = `${pinned} 1.9`

test('selects the most recent release even after a fix and compares minor versions numerically', () => {
  const history = `${fix} fix tooltips\n${next} 1.10\n${current}`
  assert.deepEqual(findUpdate(history, pinned, source), {
    sha: next,
    version: '1.10',
    source: "const VERSION = '1.10'\n",
  })
})

test('supports an existing hotfix pin and a new major version', () => {
  const history = `${next} 2.0\n${fix} tooltips\n${current}`
  assert.equal(findUpdate(history, fix, source).version, '2.0')
})

test('skips unchanged, repeated, older and prerelease versions', () => {
  assert.equal(findUpdate(current, pinned, source), undefined)
  for (const subject of ['1.9', '1.8', '1.10 beta', 'fix 1.10']) {
    const history = `${next} ${subject}\n${current}`
    assert.equal(findUpdate(history, pinned, source), undefined)
  }
})

test('stops if history or the importer cannot verify the current pin', () => {
  assert.throws(() => findUpdate(current, fix, source), /missing/)
  assert.throws(() => findUpdate(current, pinned, ''), /Cannot read/)
  assert.throws(() => findUpdate(`${pinned} 1.8`, pinned, source), /disagree/)
})

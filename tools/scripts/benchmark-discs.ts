import assert from 'node:assert/strict'
import { SandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { randomDevDisc } from '@genshin-optimizer/zzz/db/devData'

function measure(fn: () => void) {
  const ms = []
  for (let i = -2; i < 7; i++) {
    const start = performance.now()
    fn()
    if (i >= 0) ms.push(performance.now() - start)
  }
  return ms.sort((a, b) => a - b)[3].toFixed(2)
}

// Original review loop, also used to verify the indexed groups before timing.
function reference(db: ZzzDatabase) {
  const ids = [...db.discs.keys]
  const groups = []
  while (ids.length) {
    const disc = db.discs.get(ids.shift()!)!
    const { duplicated } = db.discs.findDups(disc, ids)
    if (duplicated.length) groups.push([disc, ...duplicated])
  }
  return groups
}

function benchmarkImport(db: ZzzDatabase) {
  const { discs } = db.exportZOOD()
  const file = JSON.stringify({
    format: 'ZOOD',
    version: 1,
    source: 'Scanner',
    discs,
  })
  const parsed = JSON.parse(file)
  // Settings prepares an upload once and reuses it across option changes.
  const prepared = db.prepareZOODPreview?.(parsed)
  function preview(keepMissing: boolean) {
    if (keepMissing && prepared) return prepared(true, false)
    if (typeof db.previewZOOD === 'function')
      return db.previewZOOD(
        keepMissing ? parsed : JSON.parse(file),
        keepMissing,
        false
      )

    // Settings before #115 reparses the upload on every option change.
    const input = JSON.parse(file)
    const storage = new SandboxStorage()
    storage.copyFrom(db.storage)
    const importedDatabase = new ZzzDatabase(db.dbIndex, storage)
    const importResult = importedDatabase.importZOOD(input, keepMissing, false)
    return { importedDatabase, importResult }
  }
  for (const keepMissing of [false, true]) {
    const { importedDatabase, importResult } = preview(keepMissing)
    assert.equal(importResult.discs.unchanged.length, db.discs.keys.length)
    assert.deepEqual(importedDatabase.exportZOOD().discs, discs)
  }
  return {
    initialPreviewMs: measure(() => preview(false)),
    keepMissingToggleMs: measure(() => preview(true)),
  }
}

for (const count of [500, 1000, 2000, 4000]) {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const random = Math.random
  let seed = 42
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  try {
    for (let i = 0; i < count; i++) db.discs.new(randomDevDisc())
  } finally {
    Math.random = random
  }
  assert.equal(db.discs.keys.length, count)
  const review = () => db.discs.findDuplicateGroups?.() ?? reference(db)
  assert.deepEqual(review(), reference(db))
  console.log({ count, duplicateMs: measure(review), ...benchmarkImport(db) })
}

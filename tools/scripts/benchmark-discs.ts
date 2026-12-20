import assert from 'node:assert/strict'
import { SandboxStorage } from '@genshin-optimizer/common/database'
import { filterFunction } from '@genshin-optimizer/common/util'
import { allDiscSetKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { randomDevDisc } from '@genshin-optimizer/zzz/db/devData'
import {
  discFilterConfigs,
  initialDiscFilterOption,
} from '@genshin-optimizer/zzz/util'

function measure(fn: () => void, setup?: () => void) {
  const ms = []
  for (let i = -2; i < 7; i++) {
    setup?.()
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
  // An editor query or a previous upload may already have built the
  // inventory index. Also time the first upload after a fresh hydration.
  let fresh: ZzzDatabase
  return {
    coldInitialPreviewMs:
      typeof db.previewZOOD === 'function'
        ? measure(
            () => fresh.previewZOOD(JSON.parse(file), false, false),
            () => {
              fresh = new ZzzDatabase(db.dbIndex, db.storage)
            }
          )
        : undefined,
    initialPreviewMs: measure(() => preview(false)),
    keepMissingToggleMs: measure(() => preview(true)),
  }
}

for (const count of [500, 1000, 2000, 4000, 8500]) {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const dense = new ZzzDatabase(1, new SandboxStorage())
  const random = Math.random
  let seed = 42
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  try {
    for (let i = 0; i < count; i++) db.discs.new(randomDevDisc())
    // Keep 500 distinct signatures per Slot 1 bucket. This exercises the
    // common scanner case without ambiguous IDs in the export comparison.
    const seen = new Set<string>()
    while (dense.discs.size < count) {
      const disc = randomDevDisc('1')
      disc.setKey = allDiscSetKeys[Math.floor(dense.discs.size / 500)]
      const signature = JSON.stringify(disc)
      if (seen.has(signature)) continue
      seen.add(signature)
      dense.discs.new(disc)
    }
  } finally {
    Math.random = random
  }
  assert.equal(db.discs.keys.length, count)
  const review = () => db.discs.findDuplicateGroups?.() ?? reference(db)
  assert.deepEqual(review(), reference(db))
  const queries = db.discs.values.slice(0, 100)
  for (const disc of queries)
    assert.deepEqual(
      db.discs.findDups(disc),
      db.discs.findDups(disc, db.discs.keys)
    )
  const editor100Ms = measure(() => {
    for (const disc of queries) db.discs.findDups(disc)
  })
  const excludedIds = db.discs.keys.filter((_, i) => i % 2 === 0)
  const filters = discFilterConfigs({ excludedIds })
  const filter = () =>
    db.discs.values.filter(
      filterFunction(
        {
          ...initialDiscFilterOption(),
          excluded: ['included'],
          lines: [3],
        },
        filters
      )
    )
  assert.deepEqual(
    filter(),
    db.discs.values.filter((disc, i) => {
      const lines = disc.substats.filter((stat) => stat.upgrades).length
      return i % 2 !== 0 && (lines === 0 || lines === 3)
    })
  )
  console.log({
    count,
    duplicateMs: measure(review),
    editor100Ms,
    filterMs: measure(filter),
    ...benchmarkImport(db),
    dense: benchmarkImport(dense),
  })
}

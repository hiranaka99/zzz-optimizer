import assert from 'node:assert/strict'
import { SandboxStorage } from '@genshin-optimizer/common/database'
import { filterFunction } from '@genshin-optimizer/common/util'
import { allDiscSetKeys } from '@genshin-optimizer/zzz/consts'
import {
  prepareZOODPreview,
  previewZOOD,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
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

// Links each disc to its later duplicates one by one, to verify the indexed
// groups before timing.
function reference(db: ZzzDatabase) {
  const { keys, values } = db.discs
  const order = new Map(keys.map((id, i) => [id, i]))
  const groupOf = new Map<string, string[]>()
  values.forEach((disc, i) => {
    for (const { id } of db.discs.findDups(disc).duplicated) {
      if (order.get(id)! <= i) continue
      const group = groupOf.get(disc.id) ?? [disc.id]
      const merged = [...new Set([...group, ...(groupOf.get(id) ?? [id])])]
      for (const member of merged) groupOf.set(member, merged)
    }
  })
  const byOrder = (a: string, b: string) => order.get(a)! - order.get(b)!
  return [...new Set(groupOf.values())]
    .map((group) => group.sort(byOrder))
    .sort(([a], [b]) => byOrder(a, b))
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
  const prepared = prepareZOODPreview(db, parsed)
  function preview(keepMissing: boolean) {
    if (keepMissing) return prepared(true, false)
    return previewZOOD(db, JSON.parse(file), false, false)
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
    coldInitialPreviewMs: measure(
      () => previewZOOD(fresh, JSON.parse(file), false, false),
      () => {
        fresh = new ZzzDatabase(db.dbIndex, db.storage)
      }
    ),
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
  assert.deepEqual(db.discs.duplicateCopyIds, reference(db))
  const queries = db.discs.values.slice(0, 100)
  const editor100Ms = measure(() => {
    for (const disc of queries) db.discs.findDups(disc)
  })
  const filter = () =>
    db.discs.values.filter(
      filterFunction(
        { ...initialDiscFilterOption(), lines: [3] },
        discFilterConfigs
      )
    )
  assert.deepEqual(
    filter(),
    db.discs.values.filter((disc) => {
      const lines = disc.substats.filter((stat) => stat.upgrades).length
      return lines === 0 || lines === 3
    })
  )
  // The groups stay cached until a disc changes.
  let fresh: ZzzDatabase
  console.log({
    count,
    duplicateMs: measure(
      () => fresh.discs.duplicateCopyIds,
      () => {
        fresh = new ZzzDatabase(db.dbIndex, db.storage)
      }
    ),
    editor100Ms,
    filterMs: measure(filter),
    ...benchmarkImport(db),
    dense: benchmarkImport(dense),
  })
}

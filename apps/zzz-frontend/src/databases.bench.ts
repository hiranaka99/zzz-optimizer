import {
  DBLocalStorage,
  SandboxStorage,
} from '@genshin-optimizer/common/database'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getSlotSummary, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import {
  DatabaseProvider,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { renderHook } from '@testing-library/react'
import { beforeAll, expect, test, vi } from 'vitest'

const slots = [1, 2, 3, 4] as const
const size = 2000
const active = 3
const warmups = 2
const iterations = 7

beforeAll(async () => {
  localStorage.clear()
  let seed = 42
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  })
  try {
    for (const slot of slots) {
      const storage =
        slot === active
          ? new DBLocalStorage(localStorage)
          : new SandboxStorage()
      const db = new ZzzDatabase(slot, storage)
      db.dbMeta.set({ name: `Inventory ${slot}` })
      db.chars.getOrCreate('Anby')
      db.wengines.new(maxedDevWengine(allWengineKeys[0]))
      for (let i = 0; i < size; i++)
        db.discs.set(`zzz_disc_${i}`, randomDevDisc())
      await db.toExtraLocalDB()
    }
  } finally {
    random.mockRestore()
  }
})

function summary(db: ZzzDatabase) {
  return [
    db.dbMeta.get().name,
    db.chars.keys.length,
    db.discs.keys.length,
    db.wengines.keys.length,
  ]
}

function sample() {
  const start = performance.now()
  const { result, unmount } = renderHook(
    () => {
      const context = useDatabaseContext()
      const counts = summary(context.database)
      return { context, counts, ready: performance.now() }
    },
    { wrapper: DatabaseProvider }
  )
  const mounted = performance.now()
  const { context, counts, ready } = result.current
  const summaries = slots.map((slot) => {
    if (slot === active) return counts
    const { name, numChar, numDiscs, numWengines } = getSlotSummary(
      context.databases,
      slot - 1
    )
    return [name, numChar, numDiscs, numWengines]
  })
  const complete = performance.now()
  context.database.flushBackup()
  const backedUp = performance.now()
  const first = context.database.discs.keys[0]
  context.database.discs.set(first, {
    lock: !context.database.discs.get(first)!.lock,
  })
  const edited = performance.now()
  window.dispatchEvent(new Event('pagehide'))
  const flushed = performance.now()
  unmount()

  expect(counts).toEqual(['Inventory 3', 1, size, 1])
  expect(summaries).toEqual(
    slots.map((slot) => [`Inventory ${slot}`, 1, size, 1])
  )
  return {
    counts: ready - start,
    startup: mounted - start,
    settings: complete - mounted,
    backup: backedUp - complete,
    dirtyPagehide: flushed - edited,
  }
}
test('populated database startup and first Settings summaries', {
  timeout: 30000,
}, () => {
  for (let i = 0; i < warmups; i++) sample()
  const measured = Array.from({ length: iterations }, sample)
  for (const key of [
    'counts',
    'startup',
    'settings',
    'backup',
    'dirtyPagehide',
  ] as const) {
    const times = measured.map((sample) => sample[key]).sort((a, b) => a - b)
    console.log(
      `${key} median (ms): ${times[Math.floor(iterations / 2)].toFixed(2)}`
    )
  }
  localStorage.clear()
})

import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { randomDevDisc } from '@genshin-optimizer/zzz/db/devData'

/** The same random discs in every run, so that the benchmarks compare. */
export function inventory(size: number) {
  const slots = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
  const random = Math.random
  let seed = 42
  try {
    Math.random = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
    for (let i = 0; i < size; i++) {
      const disc = randomDevDisc()
      slots[disc.slotKey].push({ ...disc, id: `disc_${i}` })
    }
  } finally {
    Math.random = random
  }
  return slots
}

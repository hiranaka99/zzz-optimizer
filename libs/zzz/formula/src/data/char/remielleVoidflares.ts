import {
  cmpEq,
  cmpGE,
  min,
  type NumNode,
  prod,
  sum,
} from '@genshin-optimizer/pando/engine'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { allListConditionals, own } from '../util'
import {
  remielleSpecialMindscape,
  remielleSpecialSources,
} from './remielleSpecialSources'

const { maxVoidflares } = mappedStats.char.Remielle.core

/**
 * Options of Remielle's `storedVoidflares` conditional: the number of stored
 * Voidflares, counting down from the maximum ("3", "2", "1", "0")
 */
export const remielleStoredVoidflareOptions = Array.from(
  { length: maxVoidflares + 1 },
  (_, i) => `${maxVoidflares - i}`
)

/**
 * Stored Voidflares for a value of Remielle's `storedVoidflares` conditional.
 * Conditionals read 0 while unset, and an untouched sheet should replay a
 * full set of Voidflares, so unset stands for the maximum.
 */
export function remielleStoredVoidflares(value: number): number {
  return value === 0
    ? maxVoidflares
    : +remielleStoredVoidflareOptions[value - 1]
}

// The two stores have separate saved counts, both full when unset.
const stores = allListConditionals('Remielle', remielleStoredVoidflareOptions)
const counts = Object.fromEntries(
  remielleStoredVoidflareOptions.map((o, i) => [
    o,
    remielleStoredVoidflares(i + 1),
  ])
)
export const remielleStoredCount = stores['storedVoidflares'].map(
  counts,
  remielleStoredVoidflares(0)
)
export const storedSpecialVoidflares = stores['storedSpecialVoidflares'].map(
  counts,
  remielleStoredVoidflares(0)
)

/**
 * Remielle's Special Voidflare source conditional. Unset selects the entry
 * grant, so its options start at the fourth hit.
 */
export const { m6SpecialVoidflares: remielleSpecialSource } =
  allListConditionals('Remielle', remielleSpecialSources.slice(1))
/** `value` while the selected Special Voidflare source is `kind`, else 0 */
export const fromSpecialSource = (
  kind: 'entry' | 'refill' | 'fourthHit',
  value: NumNode | number
) =>
  cmpEq(
    remielleSpecialSource.value,
    remielleSpecialSources.indexOf(kind),
    value
  )

// One store of up to 3 Voidflares keeps the most recent. Every Special grant
// fills it, so the ordinary ones that arrived later push out the oldest
// Special ones, and one source covers all Special Voidflares left.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_UniqueSkill.json#L736-L748
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/RemielleOrigin_Talent_01.json#L420-L438
/** Slots the ordinary Voidflares leave for Special ones */
export const remielleSpecialRoom = sum(
  maxVoidflares,
  prod(-1, remielleStoredCount)
)
/** Special Voidflares granted by entry or the 4th hit that the full store keeps */
export const remielleGrantedSpecial = min(
  storedSpecialVoidflares,
  remielleSpecialRoom
)
/**
 * Special Voidflares in the full store, beside the ordinary ones.
 * None below M1 or once the refill is spent.
 */
export const remielleFullStoreSpecialCount = cmpGE(
  own.char.mindscape,
  remielleSpecialMindscape.entry,
  sum(
    fromSpecialSource('entry', remielleGrantedSpecial),
    fromSpecialSource('fourthHit', remielleGrantedSpecial),
    fromSpecialSource('refill', remielleSpecialRoom)
  )
)

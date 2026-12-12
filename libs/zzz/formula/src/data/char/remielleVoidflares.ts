import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { allListConditionals } from '../util'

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

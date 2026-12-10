import { mappedStats } from '@genshin-optimizer/zzz/stats'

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

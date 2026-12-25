import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { expect } from 'vitest'
import { calculateAgent } from '../agentCalculator'

/** The value of an Agent's target with what is really in the database */
export const valueNow = async (database: ZzzDatabase, key: CharacterKey) =>
  (await calculateAgent(database, key))!.value!

/** Equal apart from the rounding that another order of summation brings */
export function expectSame(value: number | undefined, real: number) {
  expect(real).toBeGreaterThan(0)
  expect(value! / real).toBeCloseTo(1, 12)
}

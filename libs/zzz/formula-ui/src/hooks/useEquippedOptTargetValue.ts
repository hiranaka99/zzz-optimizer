import type { Read } from '@genshin-optimizer/game-opt/engine'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { useCallback, useMemo } from 'react'
import { agentValue, targetValue } from '../agentCalculator'
import { useResolvedOptTarget } from './useResolvedOptTarget'
import { useZzzCalcContext } from './useZzzCalcContext'

/** Evaluates listing reads for the currently equipped build. */
export function useEquippedValue() {
  const key = useCharacterContext()?.key
  const calc = useZzzCalcContext()
  return useCallback(
    (read: Read<Tag>): number | undefined =>
      key && calc && agentValue(calc, key, read),
    [key, calc]
  )
}

/**
 * What each hit of the target deals once with the equipped build, in the order
 * of `hits`. It is undefined for an unavailable hit.
 */
export function useEquippedHitValues(): (number | undefined)[] {
  const { hits } = useResolvedOptTarget()
  const equippedValue = useEquippedValue()
  return useMemo(
    () => hits.map(({ calcRead }) => calcRead && equippedValue(calcRead)),
    [hits, equippedValue]
  )
}

/**
 * What each of several hits adds to the total with the equipped build, in the
 * order of `hits`. An unavailable hit adds nothing.
 * @returns undefined for a single hit, or if none is available
 */
export function useEquippedHitTotals(): number[] | undefined {
  const { hits, several, available } = useResolvedOptTarget()
  const values = useEquippedHitValues()
  return useMemo(
    () =>
      several && available
        ? hits.map(({ count }, i) => count * (values[i] ?? 0))
        : undefined,
    [hits, several, available, values]
  )
}

/** Optimization-target value for the currently equipped build. */
export function useEquippedOptTargetValue(): number | undefined {
  const key = useCharacterContext()?.key
  const calc = useZzzCalcContext()
  const target = useResolvedOptTarget()
  return useMemo(
    () => (key && calc ? targetValue(calc, key, target) : undefined),
    [key, calc, target]
  )
}

import type { Read } from '@genshin-optimizer/game-opt/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { useCallback, useMemo } from 'react'
import { agentValue, targetValue } from '../agentCalculator'
import { useResolvedOptTarget } from './useResolvedOptTarget'
import { useSetupOwner } from './useSetupOwner'
import { useZzzCalcContext } from './useZzzCalcContext'

/**
 * Evaluates listing reads for the currently equipped build.
 * @param agent Whose numbers they read, by default those of the Agent whose
 * target is used
 */
export function useEquippedValue(agent?: CharacterKey) {
  const owner = useSetupOwner()
  const key = agent ?? owner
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
  const key = useSetupOwner()
  const calc = useZzzCalcContext()
  const target = useResolvedOptTarget()
  return useMemo(
    () => (key && calc ? targetValue(calc, key, target) : undefined),
    [key, calc, target]
  )
}

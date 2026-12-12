import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import { useMemo } from 'react'
import { useResolvedOptTarget } from './useResolvedOptTarget'
import { useZzzCalcContext } from './useZzzCalcContext'

/** Optimization-target value for the currently equipped build. */
export function useEquippedOptTargetValue(): number | undefined {
  const character = useCharacterContext()
  const calc = useZzzCalcContext()
  const { calcRead: read } = useResolvedOptTarget()
  return useMemo(() => {
    if (!character || !calc || !read) return undefined
    return calc
      .withTag({
        src: character.key,
        dst: character.key,
        preset: 'preset0',
      })
      .compute(read).val
  }, [character, calc, read])
}

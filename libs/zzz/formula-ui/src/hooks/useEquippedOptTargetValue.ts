import type { Read } from '@genshin-optimizer/game-opt/engine'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { useCallback, useMemo } from 'react'
import { useResolvedOptTarget } from './useResolvedOptTarget'
import { useZzzCalcContext } from './useZzzCalcContext'

/** Evaluates listing reads for the currently equipped build. */
export function useEquippedValue() {
  const key = useCharacterContext()?.key
  const calc = useZzzCalcContext()
  return useCallback(
    (read: Read<Tag>): number | undefined =>
      key &&
      calc?.withTag({ src: key, dst: key, preset: 'preset0' }).compute(read)
        .val,
    [key, calc]
  )
}

/** Optimization-target value for the currently equipped build. */
export function useEquippedOptTargetValue(): number | undefined {
  const equippedValue = useEquippedValue()
  const { calcRead: read } = useResolvedOptTarget()
  return useMemo(() => read && equippedValue(read), [read, equippedValue])
}

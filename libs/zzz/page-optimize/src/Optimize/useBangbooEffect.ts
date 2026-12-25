import type { BangbooEffect } from '@genshin-optimizer/zzz/db'
import {
  bangbooEffect,
  TeamEntriesContext,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { useContext, useMemo } from 'react'

/** What the squad's Bangboo does for the main Agent and their target. */
export function useBangbooEffect(): BangbooEffect | undefined {
  const calc = useZzzCalcContext()
  const { squad, character } = useContext(TeamEntriesContext)!
  const target = useResolvedOptTarget()
  return (
    useMemo(
      () => calc && bangbooEffect(calc, squad, character.key, target),
      [calc, squad, character.key, target]
    ) ?? undefined
  )
}

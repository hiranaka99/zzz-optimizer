import type { BangbooEffect } from '@genshin-optimizer/zzz/db'
import {
  bangbooEffect,
  TeamEntriesContext,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { useContext, useMemo } from 'react'

/** What the squad's Bangboo does for the Agent whose target it is. */
export function useBangbooEffect(): BangbooEffect | undefined {
  const calc = useZzzCalcContext()
  const { squad } = useContext(TeamEntriesContext)!
  const target = useResolvedOptTarget()
  return (
    useMemo(
      () => calc && bangbooEffect(calc, squad, target.agent, target),
      [calc, squad, target]
    ) ?? undefined
  )
}

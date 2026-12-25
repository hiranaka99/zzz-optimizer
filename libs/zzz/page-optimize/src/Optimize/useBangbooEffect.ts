import type { BangbooEffect } from '@genshin-optimizer/zzz/db'
import {
  bangbooEffect,
  TeamEntriesContext,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { useContext, useMemo } from 'react'

/** What the squad's Bangboo does for the main Agent. */
export function useBangbooEffect(): BangbooEffect | undefined {
  const calc = useZzzCalcContext()
  const { squad, character } = useContext(TeamEntriesContext)!
  return (
    useMemo(
      () => calc && bangbooEffect(calc, squad, character.key),
      [calc, squad, character.key]
    ) ?? undefined
  )
}

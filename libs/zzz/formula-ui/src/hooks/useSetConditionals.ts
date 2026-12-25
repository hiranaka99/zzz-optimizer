import type { CondValue } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TeamConditional } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useTargetSetting,
} from '@genshin-optimizer/zzz/db-ui'
import {
  getConditional,
  isMember,
  isSheet,
} from '@genshin-optimizer/zzz/formula'
import { createContext, useCallback, useContext } from 'react'

function validConditional(row: CondValue): row is TeamConditional {
  const { sheet, condKey, src, dst } = row
  return (
    isSheet(sheet) &&
    isMember(src) &&
    (dst === null || isMember(dst)) &&
    !!getConditional(sheet, condKey)
  )
}

/**
 * Conditionals that aren't saved, for sheets that show something the squad
 * doesn't have. Inside, sheets read these instead of the squad's, and changes
 * go to `change` instead of the database.
 */
export const TrialConditionalsContext = createContext<{
  conditionals: TeamConditional[]
  change: (updates: readonly TeamConditional[]) => void
} | null>(null)

/** The conditionals of an Agent's squad, or those that are tried out instead. */
export function useSquadConditionals(key: CharacterKey) {
  const saved = useTargetSetting(key, 'conditionals')
  return useContext(TrialConditionalsContext)?.conditionals ?? saved
}

/** Changes the conditionals of an Agent's squad, except for unknown ones. */
export function useSetConditionals(key: CharacterKey) {
  const { database } = useDatabaseContext()
  const change = useContext(TrialConditionalsContext)?.change
  return useCallback(
    (updates: readonly CondValue[]) => {
      const valid = updates.filter(validConditional)
      if (!valid.length) return
      if (change) change(valid)
      else database.teams.setConditionals(key, valid)
    },
    [change, database.teams, key]
  )
}

import type { CondValue } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { TeamConditional } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import {
  getConditional,
  isMember,
  isSheet,
} from '@genshin-optimizer/zzz/formula'
import { useCallback } from 'react'

function validConditional(row: CondValue): row is TeamConditional {
  const { sheet, condKey, src, dst } = row
  return (
    isSheet(sheet) &&
    isMember(src) &&
    (dst === null || isMember(dst)) &&
    !!getConditional(sheet, condKey)
  )
}

export function useSetFrameConditionals(key: CharacterKey) {
  const { database } = useDatabaseContext()
  return useCallback(
    (updates: readonly CondValue[]) => {
      const valid = updates.filter(validConditional)
      if (valid.length) database.teams.setFrameConditionals(key, 0, valid)
    },
    [database.teams, key]
  )
}

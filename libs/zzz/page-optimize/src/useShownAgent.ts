import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'

/** The Agent that the page shows. */
export function useShownAgent() {
  const { database } = useDatabaseContext()
  const optCharKey = useDataEntryBase(
    database.dbMeta,
    (meta) => meta.optCharKey
  )
  // Opening Optimize should not add an unowned agent to an imported roster.
  return optCharKey ?? database.chars.keys[0] ?? allCharacterKeys[0]
}

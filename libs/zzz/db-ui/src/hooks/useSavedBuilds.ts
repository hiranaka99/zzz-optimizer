import { useDataManagerEntries } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { SavedBuild } from '@genshin-optimizer/zzz/db'
import { useMemo } from 'react'
import { useDatabaseContext } from '../context'

/** The Agent's saved builds, newest first. */
export function useSavedBuilds(agent: CharacterKey): SavedBuild[] {
  const { generatedBuildList } = useDatabaseContext().database
  const entries = useDataManagerEntries(generatedBuildList)
  return useMemo(
    () => generatedBuildList.savedBuilds(agent),
    [generatedBuildList, agent, entries]
  )
}

import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Team } from '@genshin-optimizer/zzz/db'
import { useMemo } from 'react'
import { useDatabaseContext } from '../context'

export function useTeam(
  characterKey: CharacterKey | '' | undefined
): Team | undefined {
  const { database } = useDatabaseContext()
  return useDataManagerBase(database.teams, characterKey as CharacterKey)
}

/** Validation recreates nested arrays on every team edit. Compare only the
 * selected persisted fields, keeping their references stable for providers. */
export function useTeamSlice<T extends Team | undefined, Value>(
  team: T,
  select: (team: T) => Value
) {
  const value = useMemo(() => select(team), [team, select])
  const key = useMemo(() => JSON.stringify(value), [value])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the serialized slice defines equality across validated snapshots.
  return useMemo(() => value, [key])
}

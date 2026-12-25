import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  defaultTargetSettings,
  defaultTeam,
  getTeamTarget,
  type TargetSettings,
  type Team,
} from '@genshin-optimizer/zzz/db'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useDatabaseContext } from '../context'

export function useTeam(
  characterKey: CharacterKey | '' | undefined
): Team | undefined {
  const { database } = useDatabaseContext()
  return useDataManagerBase(database.teams, characterKey as CharacterKey)
}

/** Skip subscriber renders for unrelated edits, even when validation
 * recreates the selected arrays. Cache per subscription and snapshot. */
export function useTeamSlice<Value>(
  key: CharacterKey,
  select: (team: Team) => Value
) {
  const {
    database: { teams },
  } = useDatabaseContext()
  const snapshot = useMemo(() => {
    let previous: Team | undefined
    let value: Value | undefined
    let signature: string | undefined
    return () => {
      const team = teams.get(key) ?? defaultTeam(key)
      if (previous !== team) {
        const next = select(team)
        const serialized = JSON.stringify(next)
        if (serialized !== signature) {
          value = next
          signature = serialized
        }
        previous = team
      }
      return value
    }
  }, [teams, key, select])
  return useSyncExternalStore(
    useCallback((notify) => teams.follow(key, notify), [teams, key]),
    snapshot
  )
}

/** A setting that every hit of the squad's target shares. */
export function useTargetSetting<Field extends keyof TargetSettings>(
  key: CharacterKey,
  field: Field
): TargetSettings[Field] {
  const select = useCallback(
    (team: Team) => getTeamTarget(team).settings[field],
    [field]
  )
  return useTeamSlice(key, select) ?? defaultTargetSettings[field]
}

/** Validation recreates nested arrays on every team edit. Compare only the
 * selected persisted fields, keeping their references stable for providers. */
export function useStableTeamSlice<T extends Team | undefined, Value>(
  team: T,
  select: (team: T) => Value
) {
  const value = useMemo(() => select(team), [team, select])
  const key = useMemo(() => JSON.stringify(value), [value])
  // biome-ignore lint/correctness/useExhaustiveDependencies: the serialized slice defines equality across validated snapshots.
  return useMemo(() => value, [key])
}

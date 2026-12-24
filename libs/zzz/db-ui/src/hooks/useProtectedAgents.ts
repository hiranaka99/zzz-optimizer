import { useDataManagerBase } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useDatabaseContext } from '../context'

/** Whether the player keeps this Agent's gear out of other Agents' searches. */
export function useKeepGear(characterKey: CharacterKey) {
  const { database } = useDatabaseContext()
  return !!useDataManagerBase(database.charMeta, characterKey)?.keepGear
}

/**
 * The Agents in the roster whose gear the player keeps. It stays the same array
 * until they change, whatever else is edited.
 */
export function useProtectedAgents(): readonly CharacterKey[] {
  const {
    database: { chars, charMeta },
  } = useDatabaseContext()
  const joined = useSyncExternalStore(
    useCallback(
      (notify) => {
        const unfollows = [
          chars.followStore(notify),
          charMeta.followStore(notify),
        ]
        return () => unfollows.forEach((unfollow) => unfollow())
      },
      [chars, charMeta]
    ),
    () => chars.keys.filter((key) => charMeta.get(key).keepGear).join()
  )
  return useMemo(
    () => (joined ? (joined.split(',') as CharacterKey[]) : []),
    [joined]
  )
}

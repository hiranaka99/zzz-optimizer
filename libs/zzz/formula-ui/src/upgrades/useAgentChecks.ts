import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { notEmpty } from '@genshin-optimizer/common/util'
import {
  useDatabaseContext,
  useProtectedAgents,
} from '@genshin-optimizer/zzz/db-ui'
import { useMemo } from 'react'
import { type AgentCheck, readAgentChecks } from './agentChecks'
import { useUnchanged } from './useUnchanged'

/**
 * What to check these discs against, for each Agent in the roster. An edit
 * replaces only the objects of the Agents it matters for. Render inside
 * `ValidatedTeams`.
 */
export function useAgentChecks(
  discIds: readonly string[]
): readonly AgentCheck[] {
  const { database } = useDatabaseContext()
  const protectedAgents = useProtectedAgents()
  const chars = useDataManagerValues(database.chars)
  const discs = useDataManagerValues(database.discs)
  const wengines = useDataManagerValues(database.wengines)
  const teams = useDataManagerValues(database.teams)
  const optConfigs = useDataManagerValues(database.optConfigs)
  // The values after `discIds` are what this reads from the database.
  const next = useMemo(
    () =>
      readAgentChecks(
        database,
        protectedAgents,
        discIds.map((id) => database.discs.get(id)).filter(notEmpty)
      ),
    [
      database,
      protectedAgents,
      discIds,
      chars,
      discs,
      wengines,
      teams,
      optConfigs,
    ]
  )
  return useUnchanged(next)
}

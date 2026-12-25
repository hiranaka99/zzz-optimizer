import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  type TargetAgentIssue,
  targetAgentIssue,
} from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { useMemo } from 'react'
import {
  type AgentCalculation,
  type AgentSetup,
  calculateSetup,
  equippedEngines,
  readAgentSetup,
} from '../agentCalculator'
import { loadTeamSheets } from '../teamSheets'
import { loadTargetNames } from './AgentTargetProvider'
import { useUnchanged } from './useUnchanged'
import { useUpgradeWork } from './useUpgradeWork'

type AgentInput = { key: CharacterKey; setup: AgentSetup }

export type AgentTargetState = {
  key: CharacterKey
  /** Why their target can't be used. Nothing is calculated then. */
  issue?: TargetAgentIssue | undefined
  /** Their target, not always `available`. Missing until it is calculated. */
  result?: AgentCalculation | undefined
  failed: boolean
}

/**
 * Loads all that a page needs to show an Agent's setup, so that choosing it
 * doesn't take the page away. Works in small steps.
 */
async function* calculateTarget(
  { setup }: AgentInput,
  signal: AbortSignal
): AsyncGenerator<AgentCalculation[]> {
  const { members } = setup.squad
  await loadTeamSheets(
    members,
    equippedEngines([setup.agent, ...setup.teammates])
  )
  // Loaded sheets don't leave the page any time in between.
  await new Promise((resolve) => setTimeout(resolve))
  if (signal.aborted) return
  const result = calculateSetup(setup)
  await loadTargetNames(result.target)
  yield [result]
}

/**
 * The target that each of these Agents has in their own setup, and whether the
 * gear of `geared` can be for it. Follows the database while it is mounted.
 */
export function useAgentTargets(
  geared: CharacterKey,
  keys: readonly CharacterKey[]
): AgentTargetState[] {
  const { database } = useDatabaseContext()
  const chars = useDataManagerValues(database.chars)
  const discs = useDataManagerValues(database.discs)
  const wengines = useDataManagerValues(database.wengines)
  const teams = useDataManagerValues(database.teams)
  // The values after `keys` are what this reads from the database.
  const states = useMemo(
    () =>
      keys.map((key) => {
        const issue =
          key === geared ? undefined : targetAgentIssue(database, geared, key)
        const setup = issue ? undefined : readAgentSetup(database, key)
        return { key, issue, setup }
      }),
    [database, geared, keys, chars, discs, wengines, teams]
  )
  const inputs = useUnchanged(
    useMemo(
      () => states.flatMap(({ key, setup }) => (setup ? [{ key, setup }] : [])),
      [states]
    )
  )
  const results = useUpgradeWork(inputs, calculateTarget)
  return states.map(({ key, issue }) => {
    const input = inputs.find((input) => input.key === key)
    const result = input && results.get(input)
    return {
      key,
      issue,
      result: result?.found[0],
      failed: result?.state === 'failed',
    }
  })
}

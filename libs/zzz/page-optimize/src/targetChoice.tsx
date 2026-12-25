import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  countedHits,
  getTeamTarget,
  type TargetAgentIssue,
  type Team,
  targetAgentIssue,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacter,
  useCharacterContext,
  useDatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  useResolvedOptTarget,
  useSetupOwner,
} from '@genshin-optimizer/zzz/formula-ui'
import { createContext, useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export type TargetChoice = {
  /** Whose target the player chose. Missing for the Agent's own. */
  agent?: CharacterKey | undefined
  /**
   * Why that target can't be used right now. The choice stays saved, and the
   * own target doesn't take its place: that would answer another question.
   */
  issue?: TargetAgentIssue | undefined
}

/** What the player chose, also while it can't be used. See `useTargetAgent`. */
export const TargetChoiceContext = createContext<TargetChoice>({})

/** Decides whose setup the page of an Agent uses. */
export function useTargetChoice(
  characterKey: CharacterKey,
  ownTeam: Team | undefined
): TargetChoice & {
  /** The setup that is used. The own one while the chosen one can't be. */
  team: Team | undefined
} {
  const { database } = useDatabaseContext()
  const agent = ownTeam && getTeamTarget(ownTeam).agent
  // These, and `ownTeam`, are what the issue depends on.
  const team = useTeam(agent)
  useCharacter(agent)
  const issue = agent && targetAgentIssue(database, characterKey, agent)
  return { agent, issue, team: agent && !issue ? team : ownTeam }
}

/**
 * The Agent whose target, squad, conditionals and enemy are used here, unless
 * they are those of the Agent whose gear changes.
 */
export function useTargetAgent(): CharacterKey | undefined {
  const owner = useSetupOwner()
  return owner === useCharacterContext()?.key ? undefined : owner
}

/**
 * Changes with whose target is used and with its hits. What was found out about
 * one target, such as its last value, says nothing about another. Two Agents can
 * have the same hits, such as their ATK. Whether the enemy is Stunned is a
 * setting, whose effect the player can see.
 */
export function useTargetId(): string {
  const owner = useSetupOwner()
  const { list } = useResolvedOptTarget()
  return JSON.stringify([
    owner,
    countedHits(list.map(({ ref, count }) => ({ ref, count }))),
  ])
}

/**
 * Names what a value measures. With another Agent's target, it says whose it is,
 * as the values and stats around it are those of the Agent whose gear changes.
 */
export function useAgentMetric() {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  return useCallback(
    (metric: string, agent: CharacterKey | undefined) =>
      agent
        ? t('agentMetric', { agent: t(`charNames_gen:${agent}`), metric })
        : metric,
    [t]
  )
}

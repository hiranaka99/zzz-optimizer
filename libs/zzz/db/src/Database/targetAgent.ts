import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { ZzzDatabase } from './Database'
import { type Team, teamCharacterKeys } from './DataManagers/TeamDataManager'

/**
 * Why the target of another Agent can't be used:
 * - `leftSquad`: they aren't in the squad of the Agent whose gear changes
 * - `notInRoster`: they aren't in the roster
 * - `notInSquad`: their own squad lacks the Agent whose gear changes, also
 *   because they have no squad yet. So that gear can't matter for their hits.
 */
export type TargetAgentIssue = 'leftSquad' | 'notInRoster' | 'notInSquad'

/**
 * Whether the gear of `geared` can be for the target of `member`. This doesn't
 * say whether that target is available, which only a calculator knows.
 * @returns the first reason why not, or undefined if it can
 */
export function targetAgentIssue(
  { chars, teams }: ZzzDatabase,
  geared: CharacterKey,
  member: CharacterKey
): TargetAgentIssue | undefined {
  if (!isInSquad(teams.get(geared), member)) return 'leftSquad'
  if (!chars.get(member)) return 'notInRoster'
  if (!isInSquad(teams.get(member), geared)) return 'notInSquad'
  return undefined
}

const isInSquad = (team: Team | undefined, agent: CharacterKey) =>
  !!team && teamCharacterKeys(team).includes(agent)

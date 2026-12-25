import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  changeConditionals,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import type { AgentSetup, SquadMember } from '../agentCalculator'
import type { SetupChange } from './setupChanges'

/**
 * Gives a squad member another W-Engine. It starts with the conditionals that
 * the squad has saved.
 * @param updates Conditionals to change after that, in order
 */
export function wengineChange(
  { agent, squad }: AgentSetup,
  member: CharacterKey,
  wengine: NonNullable<SquadMember['wengine']>,
  updates: readonly TeamConditional[] = []
): SetupChange {
  return {
    member,
    build: { wengine },
    conditionals: changeConditionals(
      agent.character.key,
      squad.settings.conditionals,
      updates
    ),
  }
}

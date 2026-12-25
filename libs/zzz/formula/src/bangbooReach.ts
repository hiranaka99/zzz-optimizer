import type {
  BangbooKey,
  CharacterKey,
  FactionKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'
import biggestFan from '@genshin-optimizer/zzz/stats/bangboo/BiggestFan'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'

type SquadNeed =
  /** The effect reaches every Agent once the squad has one of these. */
  | { specialty: SpecialtyKey }
  /** The effect reaches every Agent once the squad has `count` of these. */
  | { faction: FactionKey; count: number }
  /** The effect reaches only these Agents. */
  | { agents: readonly CharacterKey[] }

/** What a squad lacks for a Bangboo's effect, and how many it has of it */
export type MissingAgents = SquadNeed & { present: number }

// ZZZ 3.4, the Additional Ability of each:
// https://github.com/genshin-optimizer/zzz-hakushin-data/tree/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo
const squadNeeds: Partial<
  Record<BangbooKey, (additionalAbility: number) => SquadNeed>
> = {
  Knightboo: () => ({ specialty: 'support' }),
  BiggestFan: (additionalAbility) => ({
    faction: 'AngelsOfDelusion',
    count: biggestFan.additionalAbility.angelsOfDelusion[additionalAbility],
  }),
  Sleepwalkerboo: () => ({ agents: ['Sunbringer'] }),
  // The Agent Robin, not the Bangboo of that name
  PomPom: () => ({ agents: ['Kafka', 'Robin'] }),
}

/**
 * The Agents of a squad whom its Bangboo's effect can reach, and what is missing
 * if it reaches none. The calculation and the page both use this, so they agree.
 *
 * It only asks who is in the squad. So unlike for an Additional Ability, a squad
 * member counts even if they aren't in the roster and have no stats.
 */
export function bangbooReach(
  { key, additionalAbility }: { key: BangbooKey; additionalAbility: number },
  members: readonly CharacterKey[]
): { agents: readonly CharacterKey[]; missing?: MissingAgents } {
  const need = squadNeeds[key]?.(additionalAbility)
  if (!need) return { agents: members }
  const counted = members.filter((member) => {
    if ('agents' in need) return need.agents.includes(member)
    const { specialty, faction } = getCharacterMeta(member)
    return 'specialty' in need
      ? specialty === need.specialty
      : faction === need.faction
  })
  const present = counted.length
  if (present < ('count' in need ? need.count : 1))
    return { agents: [], missing: { ...need, present } }
  return { agents: 'agents' in need ? counted : members }
}

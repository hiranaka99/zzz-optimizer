import { range } from '@genshin-optimizer/common/util'
import {
  allPhaseKeys,
  allSkillKeys,
  coreByLevel,
  type PhaseKey,
  type SkillKey,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import type { SquadMember } from '../agentCalculator'
import type { SetupChange } from './setupChanges'

const maxMindscape = 6

/** The changes to try out on a squad member's levels, Mindscape and W-Engine */
export function agentChanges({ character, wengine }: SquadMember): {
  /** One more level of each skill and the Core Skill that isn't at its maximum */
  skills: { skill: SkillKey | 'core'; level: number; change: SetupChange }[]
  /** Going from the current Mindscape to each further one, all in between included */
  mindscapes: { mindscape: number; change: SetupChange }[]
  /** The next phase of the equipped W-Engine, if there is one */
  phases: { phase: PhaseKey; change: SetupChange }[]
} {
  const { key: member } = character
  const skillMax = skillByLevel(character.level)
  const coreMax = coreByLevel(character.level)
  return {
    skills: ([...allSkillKeys, 'core'] as const).flatMap((skill) => {
      const level = character[skill] + 1
      if (level > (skill === 'core' ? coreMax : skillMax)) return []
      const build = { character: { ...character, [skill]: level } }
      return [{ skill, level, change: { member, build } }]
    }),
    // The calculator adds the skill levels of Mindscapes 3 and 5 itself.
    mindscapes: range(character.mindscape + 1, maxMindscape).map(
      (mindscape) => ({
        mindscape,
        change: { member, build: { character: { ...character, mindscape } } },
      })
    ),
    phases: wengine
      ? allPhaseKeys
          .filter((phase) => phase === wengine.phase + 1)
          .map((phase) => ({
            phase,
            change: { member, build: { wengine: { ...wengine, phase } } },
          }))
      : [],
  }
}

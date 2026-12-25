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
import type { TrialChange } from './trialChanges'

const maxMindscape = 6

/** The changes to try out on a squad member's levels, Mindscape and W-Engine */
export function agentChanges({ character, wengine }: SquadMember): {
  /** One more level of each skill and the Core Skill that isn't at its maximum */
  skills: { skill: SkillKey | 'core'; level: number; change: TrialChange }[]
  /** Going from the current Mindscape to each further one, all in between included */
  mindscapes: { mindscape: number; change: TrialChange }[]
  /** The next phase of the equipped W-Engine, if there is one */
  phase?: { phase: PhaseKey; change: TrialChange }
} {
  const { key: member } = character
  const skillMax = skillByLevel(character.level)
  const coreMax = coreByLevel(character.level)
  const phase =
    wengine && allPhaseKeys.find((phase) => phase === wengine.phase + 1)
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
    phase: phase && {
      phase,
      change: { member, build: { wengine: { ...wengine, phase } } },
    },
  }
}

import { notEmpty } from '@genshin-optimizer/common/util'
import { toTag } from '@genshin-optimizer/zzz/formula/validation'
import type { Team } from './DataManagers/TeamDataManager'

export function teamToSolverFrames(team: Team) {
  return team.frames
    .map(({ ref, multiplier }) => {
      if (!ref) return undefined
      const tag = toTag(ref)
      if (!tag) return undefined
      return { tag, multiplier }
    })
    .filter(notEmpty)
}

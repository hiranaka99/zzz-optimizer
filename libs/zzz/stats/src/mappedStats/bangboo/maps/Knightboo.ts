import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import { getBangbooStat } from '../../../bangboo'

const key: BangbooKey = 'Knightboo'
const { additionalAbilityParams } = getBangbooStat(key)

const dm = {
  additionalAbility: {
    atk: additionalAbilityParams[0],
    atkPerLevel: additionalAbilityParams[1],
  },
} as const

export default dm

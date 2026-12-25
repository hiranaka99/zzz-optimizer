import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import { getBangbooStat } from '../../../bangboo'

const key: BangbooKey = 'Sleepwalkerboo'
const { additionalAbilityParams } = getBangbooStat(key)

const dm = {
  additionalAbility: {
    indep_dmg_: additionalAbilityParams[0],
  },
} as const

export default dm

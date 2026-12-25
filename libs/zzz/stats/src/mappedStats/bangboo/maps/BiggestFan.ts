import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import { getBangbooStat } from '../../../bangboo'

const key: BangbooKey = 'BiggestFan'
const { additionalAbilityParams } = getBangbooStat(key)

const dm = {
  additionalAbility: {
    /** How many of their Agents the squad needs */
    angelsOfDelusion: additionalAbilityParams[0],
    atk: additionalAbilityParams[1],
  },
} as const

export default dm

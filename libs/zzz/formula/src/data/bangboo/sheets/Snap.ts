import { subscript } from '@genshin-optimizer/pando/engine'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/bangboo/Snap'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
} from '../../util'

const key: BangbooKey = 'Snap'
const { activeSkill } = own.bangboo

const { superstar } = allBoolConditionals(key)

const sheet = register(
  key,
  // Only for the Agent who triggers it, and it doesn't stack. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54015.json#L215
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/BangbooAbility/BooparazziAbility/Bangboo_Booparazzi_Skill.json#L41-L53
  registerBuff(
    'superstar_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      superstar.ifOn(
        percent(subscript(activeSkill, dm.activeSkill.common_dmg_))
      )
    )
  )
)
export default sheet

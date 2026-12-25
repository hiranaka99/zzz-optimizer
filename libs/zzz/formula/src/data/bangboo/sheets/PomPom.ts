import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/bangboo/PomPom'
import { own, ownBuff, percent, register, registerBuff } from '../../util'

const key: BangbooKey = 'PomPom'
const { additionalAbility, reached } = own.bangboo

const sheet = register(
  key,
  // Always on. See `independentDmgMult` for how it counts. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54025.json#L261
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Bangboo_Rabbit_MathSkill.json#L179-L227
  registerBuff(
    'indep_dmg_',
    ownBuff.combat.indep_dmg_.add(
      cmpGE(
        reached,
        1,
        percent(subscript(additionalAbility, dm.additionalAbility.indep_dmg_))
      )
    )
  )
)
export default sheet

import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/bangboo/BiggestFan'
import { own, ownBuff, register, registerBuff } from '../../util'

const key: BangbooKey = 'BiggestFan'
const { additionalAbility, reached } = own.bangboo

const sheet = register(
  key,
  // For the whole squad. Its Active Skill renews the 30s every 24s, so it stays
  // on. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54010.json#L163-L265
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Bangboo_BiggestFan_MathSkill.json#L66-L147
  registerBuff(
    'atk',
    ownBuff.combat.atk.add(
      cmpGE(reached, 1, subscript(additionalAbility, dm.additionalAbility.atk))
    )
  )
)
export default sheet

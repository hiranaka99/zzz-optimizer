import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/bangboo/Knightboo'
import {
  allBoolConditionals,
  own,
  ownBuff,
  register,
  registerBuff,
} from '../../util'

const key: BangbooKey = 'Knightboo'
const { lvl, additionalAbility, reached } = own.bangboo
const { atk, atkPerLevel } = dm.additionalAbility

const { knightsStar } = allBoolConditionals(key)

const sheet = register(
  key,
  // Only for the Agent who touches a star. The game doesn't round it. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/53017.json#L249
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/BangbooAbility/KnightbooAbility/Bangboo_Knightboo_MathSkill.json#L66-L151
  registerBuff(
    'knightsStar_atk',
    ownBuff.combat.atk.add(
      knightsStar.ifOn(
        cmpGE(
          reached,
          1,
          sum(
            subscript(additionalAbility, atk),
            prod(lvl, subscript(additionalAbility, atkPerLevel))
          )
        )
      )
    )
  )
)
export default sheet

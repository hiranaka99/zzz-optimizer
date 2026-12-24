import { cmpEq, cmpGE, prod } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'YunkuiTales'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { uponLaunchExSpecialChainOrUlt } = allNumConditionals(key, true, 0, 3)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  registerBuff(
    'set4_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(discCount, 4, prod(uponLaunchExSpecialChainOrUlt, percent(0.04)))
    ),
    showCond4Set
  ),
  // The wearer only, ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/33100.json#L5
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Suit_Ability_50433100.json#L40-L68
  registerBuff(
    'set4_sheer_dmg_',
    ownBuff.combat.sheer_dmg_.add(
      cmpGE(discCount, 4, cmpEq(uponLaunchExSpecialChainOrUlt, 3, percent(0.1)))
    ),
    showCond4Set
  )
)
export default sheet

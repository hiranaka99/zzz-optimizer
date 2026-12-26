import { cmpGE, prod } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allNumConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'ChaoticMetal'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { trigger_corruption } = allNumConditionals(key, true, 0, 6)
const sheet = registerDisc(
  key,
  entriesForDisc(key),
  registerBuff(
    'set4_passive',
    ownBuff.combat.crit_dmg_.add(cmpGE(discCount, 4, percent(0.2))),
    showCond4Set
  ),
  registerBuff(
    'set4_cond_trigger_corruption',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(discCount, 4, prod(trigger_corruption, percent(0.055)))
    ),
    showCond4Set
  )
)
export default sheet

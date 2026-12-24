import { cmpGE, prod } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc, sharedDmgTypeBonus } from '../util'

const key: DiscSetKey = 'PolarMetal'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { freeze_shatter } = allBoolConditionals(key)

const set4_dmg_ = cmpGE(
  discCount,
  4,
  prod(percent(0.2), freeze_shatter.ifOn(2, 1))
)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Passive + conditional
  // Listed once, and applied per damage type
  registerBuff(
    'set4_basic_dash_dmg_',
    ownBuff.combat.common_dmg_.add(set4_dmg_),
    showCond4Set,
    undefined,
    false
  ),
  namedEntries(
    'set4_basic_dash_dmg_',
    sharedDmgTypeBonus(ownBuff.combat.dmg_, ['basic', 'dash'], set4_dmg_)
  )
)
export default sheet

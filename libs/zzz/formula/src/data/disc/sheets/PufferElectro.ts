import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'PufferElectro'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { launching_ult } = allBoolConditionals(key)

const sheet = registerDisc(
  key,
  entriesForDisc(key),

  registerBuff(
    'set4_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      cmpGE(discCount, 4, percent(0.2))
    ),
    showCond4Set
  ),
  registerBuff(
    'set4_cond_launching_ult_atk_',
    ownBuff.combat.atk_.add(
      cmpGE(discCount, 4, launching_ult.ifOn(percent(0.15)))
    ),
    showCond4Set
  )
)
export default sheet

import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/FlightOfFancy'
import { allNumConditionals, own, ownBuff, registerBuff } from '../../util'
import {
  cmpSpecialtyAndEquipped,
  entriesForWengine,
  registerWengine,
  showSpecialtyAndEquipped,
} from '../util'

const key: WengineKey = 'FlightOfFancy'
const { phase } = own.wengine

const { etherDmg } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,
  entriesForWengine(key),
  registerBuff(
    'anomBuildup_',
    ownBuff.combat.anomBuildup_.add(
      cmpSpecialtyAndEquipped(key, subscript(phase, dm.anomBuildup_))
    ),
    showSpecialtyAndEquipped(key)
  ),

  registerBuff(
    'etherDmg_anomProf',
    ownBuff.combat.anomProf.add(
      cmpSpecialtyAndEquipped(
        key,
        prod(etherDmg, subscript(phase, dm.anomProf))
      )
    ),
    showSpecialtyAndEquipped(key)
  )
)
export default sheet

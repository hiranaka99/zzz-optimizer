import { subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/BunnyBand'
import { allBoolConditionals, own, ownBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'BunnyBand'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { wearerShielded } = allBoolConditionals(key)

const sheet = registerWengine(
  key,

  buff('passive_hp_', ownBuff.combat.hp_.add(gate(subscript(phase, dm.hp_)))),

  buff(
    'atk_',
    ownBuff.combat.atk_.add(
      gate(wearerShielded.ifOn(subscript(phase, dm.atk_)))
    )
  )
)
export default sheet

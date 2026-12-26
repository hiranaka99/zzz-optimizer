import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/KaboomTheCannon'
import { allNumConditionals, own, teamBuff } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'KaboomTheCannon'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { allyHitsEnemy } = allNumConditionals(key, true, 0, dm.stacks)

const sheet = registerWengine(
  key,

  buff(
    'atk_',
    teamBuff.combat.atk_.addOnce(
      key,
      gate(prod(allyHitsEnemy, subscript(phase, dm.atk_)))
    )
  )
)
export default sheet

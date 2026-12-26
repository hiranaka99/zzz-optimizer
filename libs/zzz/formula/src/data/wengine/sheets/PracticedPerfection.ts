import { prod, subscript } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/wengine/PracticedPerfection'
import { allNumConditionals, own, ownBuff, percent } from '../../util'
import { registerWengine, wengineBuffs } from '../util'

const key: WengineKey = 'PracticedPerfection'
const { phase } = own.wengine
const { buff, gate } = wengineBuffs(key)

const { stacks } = allNumConditionals(key, true, 0, dm.maxStacks)

const sheet = registerWengine(
  key,
  buff(
    'anomMas',
    ownBuff.combat.anomMas.add(gate(subscript(phase, dm.anomMas)))
  ),

  buff(
    'stacks_phys_dmg_',
    ownBuff.combat.dmg_.physical.add(
      gate(prod(stacks, percent(subscript(phase, dm.phys_dmg_))))
    )
  )
)
export default sheet

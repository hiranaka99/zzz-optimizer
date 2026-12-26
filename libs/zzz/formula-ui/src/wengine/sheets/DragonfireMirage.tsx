import * as DragonfireMirage from '@genshin-optimizer/zzz/formula/meta/wengine/DragonfireMirage'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'DragonfireMirage'
const [, ch] = trans('wengine', key)
const cond = DragonfireMirage.conditionals
const buff = DragonfireMirage.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('exSpecialOrEnterCombat'),
      metadata: cond.exSpecialOrEnterCombat,
      fields: [
        fieldForBuff(buff.cond_fire_dmg_),
        fieldForBuff(buff.cond_fire_sharp_dmg_),
      ],
    },
  },
])

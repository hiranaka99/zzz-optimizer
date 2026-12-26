import * as BigCylinder from '@genshin-optimizer/zzz/formula/meta/wengine/BigCylinder'
import dm from '@genshin-optimizer/zzz/stats/wengine/BigCylinder'
import { cooldownField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BigCylinder'
const [, ch] = trans('wengine', key)
const buff = BigCylinder.buffs
const formula = BigCylinder.formulas

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_dmg_red_)],
  },
  {
    type: 'fields',
    fields: [
      {
        title: ch('damage'),
        fieldRef: formula.damage.tag,
      },
      cooldownField(dm.cooldown),
    ],
  },
])

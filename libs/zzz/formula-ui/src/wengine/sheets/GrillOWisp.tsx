import * as GrillOWisp from '@genshin-optimizer/zzz/formula/meta/wengine/GrillOWisp'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'GrillOWisp'
const [, ch] = trans('wengine', key)
const cond = GrillOWisp.conditionals
const buff = GrillOWisp.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.fire_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.hpDecreased,
      fields: [fieldForBuff(buff.crit_)],
    },
  },
])

import * as DreamlitHearth from '@genshin-optimizer/zzz/formula/meta/wengine/DreamlitHearth'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'DreamlitHearth'
const [, ch] = trans('wengine', key)
const cond = DreamlitHearth.conditionals
const buff = DreamlitHearth.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.enerRegen)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.etherVeilActive,
      fields: [fieldForBuff(buff.common_dmg_), fieldForBuff(buff.hp_)],
    },
  },
])

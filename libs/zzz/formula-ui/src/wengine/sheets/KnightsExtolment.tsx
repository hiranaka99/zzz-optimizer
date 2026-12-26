import * as KnightsExtolment from '@genshin-optimizer/zzz/formula/meta/wengine/KnightsExtolment'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'KnightsExtolment'
const [, ch] = trans('wengine', key)
const cond = KnightsExtolment.conditionals
const buff = KnightsExtolment.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.battleEdge,
      fields: [
        fieldForBuff(buff.cond_crit_dmg_),
        fieldForBuff(buff.cond_ice_resIgn_),
      ],
    },
  },
])

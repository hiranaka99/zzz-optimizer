import * as MarcatoDesire from '@genshin-optimizer/zzz/formula/meta/wengine/MarcatoDesire'
import dm from '@genshin-optimizer/zzz/stats/wengine/MarcatoDesire'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'MarcatoDesire'
const [, ch] = trans('wengine', key)
const cond = MarcatoDesire.conditionals
const buff = MarcatoDesire.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.exSpecialOrChainHitsEnemy,
      fields: [fieldForBuff(buff.atk_), durationField(dm.duration)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.attributeAnomalyInflicted,
    },
  },
])

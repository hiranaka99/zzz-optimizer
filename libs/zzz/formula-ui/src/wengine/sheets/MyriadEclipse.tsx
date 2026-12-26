import * as MyriadEclipse from '@genshin-optimizer/zzz/formula/meta/wengine/MyriadEclipse'
import dm from '@genshin-optimizer/zzz/stats/wengine/MyriadEclipse'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'MyriadEclipse'
const [, ch] = trans('wengine', key)
const cond = MyriadEclipse.conditionals
const buff = MyriadEclipse.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.crit_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.deathSentence,
      fields: [
        fieldForBuff(buff.deathSentence_defIgn_),
        durationField(dm.duration),
      ],
    },
  },
])

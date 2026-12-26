import * as FlamemakerShaker from '@genshin-optimizer/zzz/formula/meta/wengine/FlamemakerShaker'
import dm from '@genshin-optimizer/zzz/stats/wengine/FlamemakerShaker'
import { cooldownField, durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'FlamemakerShaker'
const [, ch] = trans('wengine', key)
const cond = FlamemakerShaker.conditionals
const buff = FlamemakerShaker.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.enerRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.exSpecialAssistHits,
      fields: [
        fieldForBuff(buff.common_dmg_),
        durationField(dm.duration),
        cooldownField(dm.cooldown),
        fieldForBuff(buff.anomProf),
        durationField(dm.anomProfDuration),
      ],
    },
  },
])

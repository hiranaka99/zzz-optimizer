import * as WeepingCradle from '@genshin-optimizer/zzz/formula/meta/wengine/WeepingCradle'
import dm from '@genshin-optimizer/zzz/stats/wengine/WeepingCradle'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'WeepingCradle'
const [, ch] = trans('wengine', key)
const cond = WeepingCradle.conditionals
const buff = WeepingCradle.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_offField'),
      metadata: cond.offField,
      fields: [fieldForBuff(buff.cond_enerRegen)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_atk'),
      metadata: cond.attack,
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_stacks'),
      metadata: cond.stacks,
      fields: [fieldForBuff(buff.cond_dmg_), durationField(dm.duration)],
    },
  },
])

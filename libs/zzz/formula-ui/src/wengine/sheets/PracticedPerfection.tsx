import * as PracticedPerfection from '@genshin-optimizer/zzz/formula/meta/wengine/PracticedPerfection'
import dm from '@genshin-optimizer/zzz/stats/wengine/PracticedPerfection'
import { durationField, fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'PracticedPerfection'
const cond = PracticedPerfection.conditionals
const buff = PracticedPerfection.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.anomMas)],
  },
  {
    type: 'conditional',
    conditional: {
      metadata: cond.stacks,
      label: st('stacks'),
      fields: [fieldForBuff(buff.stacks_phys_dmg_), durationField(dm.duration)],
    },
  },
])

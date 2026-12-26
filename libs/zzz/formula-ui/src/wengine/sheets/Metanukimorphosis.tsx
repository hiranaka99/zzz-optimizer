import * as Metanukimorphosis from '@genshin-optimizer/zzz/formula/meta/wengine/Metanukimorphosis'
import dm from '@genshin-optimizer/zzz/stats/wengine/Metanukimorphosis'
import { durationField, fieldForBuff, st, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'Metanukimorphosis'
const [, ch] = trans('wengine', key)
const cond = Metanukimorphosis.conditionals
const buff = Metanukimorphosis.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      metadata: cond.physical_exSpecial_ult,
      label: ch('physical_exSpecial_ult_cond'),
      fields: [
        fieldForBuff(buff.physical_exSpecial_ult_anomMas),
        durationField(dm.amDuration),
      ],
    },
  },
  {
    type: 'conditional',
    conditional: {
      metadata: cond.aftershock,
      label: st('uponHit.1', {
        val1: '$t(skills.aftershock)',
      }),
      fields: [
        fieldForBuff(buff.aftershock_team_anomProf),
        durationField(dm.apDuration),
      ],
    },
  },
])

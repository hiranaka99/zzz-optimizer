import * as PeacekeeperSpecialized from '@genshin-optimizer/zzz/formula/meta/wengine/PeacekeeperSpecialized'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'PeacekeeperSpecialized'
const [, ch] = trans('wengine', key)
const cond = PeacekeeperSpecialized.conditionals
const buff = PeacekeeperSpecialized.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.shielded,
      fields: [fieldForBuff(buff.enerRegen)],
    },
  },
  {
    type: 'fields',
    fields: [
      {
        title: ch('passive_exSpecial_assistFollowUp_anomBuildup_'),
        fieldRef: buff.passive_exSpecial_assistFollowUp_anomBuildup_.tag,
      },
    ],
  },
])

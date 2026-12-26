import * as HeartstringNocturne from '@genshin-optimizer/zzz/formula/meta/wengine/HeartstringNocturne'
import dm from '@genshin-optimizer/zzz/stats/wengine/HeartstringNocturne'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'HeartstringNocturne'
const [, ch] = trans('wengine', key)
const cond = HeartstringNocturne.conditionals
const buff = HeartstringNocturne.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_dmg_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.heartstring,
      fields: [
        {
          title: ch('chain_ult_resIgn_fire_'),
          fieldRef: buff.chain_ult_resIgn_fire_.tag,
        },
        durationField(dm.duration),
      ],
    },
  },
])

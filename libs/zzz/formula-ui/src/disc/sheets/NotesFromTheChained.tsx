import * as NotesFromTheChained from '@genshin-optimizer/zzz/formula/meta/disc/NotesFromTheChained'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'NotesFromTheChained'
const [, ch] = trans('disc', key)
const cond = NotesFromTheChained.conditionals
const buff = NotesFromTheChained.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_abloom'),
        metadata: cond.triggersAbloom,
        fields: [fieldForBuff(buff.set4_anomProf)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond_freeze'),
        metadata: cond.triggersFreeze,
        fields: [
          {
            title: ch('set4_anomaly_disorder_buff_'),
            fieldRef: buff.set4_anomaly_disorder_buff_.tag,
          },
        ],
      },
    },
  ],
})

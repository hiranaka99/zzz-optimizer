import * as OdeOfResurrectedWings from '@genshin-optimizer/zzz/formula/meta/wengine/OdeOfResurrectedWings'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'OdeOfResurrectedWings'
const [, ch] = trans('wengine', key)
const cond = OdeOfResurrectedWings.conditionals
const buff = OdeOfResurrectedWings.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_anomProf)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.refringeTriggered,
      fields: [
        fieldForBuff(buff.cond_anomaly_buff_),
        fieldForBuff(buff.cond_common_dmg_),
      ],
    },
  },
  {
    type: 'conditional',
    conditional: {
      metadata: cond.luminizeBuildup,
      label: (_, value) =>
        ch(`buildup.${cond.luminizeBuildup.list[value - 1] ?? 'default'}`),
    },
  },
  { type: 'text', text: ch('buildupNote') },
])

import * as WeepingGemini from '@genshin-optimizer/zzz/formula/meta/wengine/WeepingGemini'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'WeepingGemini'
const [, ch] = trans('wengine', key)
const cond = WeepingGemini.conditionals
const buff = WeepingGemini.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.anomaly_stack,
      fields: [fieldForBuff(buff.anomProf)],
    },
  },
])

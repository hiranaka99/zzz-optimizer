import * as StarlightEngine from '@genshin-optimizer/zzz/formula/meta/wengine/StarlightEngine'
import dm from '@genshin-optimizer/zzz/stats/wengine/StarlightEngine'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'StarlightEngine'
const [, ch] = trans('wengine', key)
const cond = StarlightEngine.conditionals
const buff = StarlightEngine.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.dodgecounter_quickassist,
      fields: [fieldForBuff(buff.cond_dmg_), durationField(dm.duration)],
    },
  },
])

import * as StarlightEngineReplica from '@genshin-optimizer/zzz/formula/meta/wengine/StarlightEngineReplica'
import dm from '@genshin-optimizer/zzz/stats/wengine/StarlightEngineReplica'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'StarlightEngineReplica'
const [, ch] = trans('wengine', key)
const cond = StarlightEngineReplica.conditionals
const buff = StarlightEngineReplica.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.hit_away,
      fields: [fieldForBuff(buff.cond_dmg_), durationField(dm.duration)],
    },
  },
])

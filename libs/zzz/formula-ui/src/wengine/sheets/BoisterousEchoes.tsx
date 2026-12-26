import * as BoisterousEchoes from '@genshin-optimizer/zzz/formula/meta/wengine/BoisterousEchoes'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'BoisterousEchoes'
const [, ch] = trans('wengine', key)
const cond = BoisterousEchoes.conditionals
const buff = BoisterousEchoes.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_enemyAnomaly'),
      metadata: cond.enemyAnomaly,
      fields: [fieldForBuff(buff.cond_common_dmg_)],
    },
  },
])

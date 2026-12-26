import * as ElectroLipGloss from '@genshin-optimizer/zzz/formula/meta/wengine/ElectroLipGloss'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'ElectroLipGloss'
const [, ch] = trans('wengine', key)
const cond = ElectroLipGloss.conditionals
const buff = ElectroLipGloss.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.anomalyOnEnemy,
      fields: [fieldForBuff(buff.atk_), fieldForBuff(buff.common_dmg_)],
    },
  },
])

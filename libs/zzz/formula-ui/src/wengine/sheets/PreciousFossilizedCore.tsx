import * as PreciousFossilizedCore from '@genshin-optimizer/zzz/formula/meta/wengine/PreciousFossilizedCore'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'PreciousFossilizedCore'
const [, ch] = trans('wengine', key)
const cond = PreciousFossilizedCore.conditionals
const buff = PreciousFossilizedCore.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond1'),
      metadata: cond.enemyHpGE50,
      fields: [fieldForBuff(buff.daze_)],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond2'),
      metadata: cond.enemyHpGE75,
    },
  },
])

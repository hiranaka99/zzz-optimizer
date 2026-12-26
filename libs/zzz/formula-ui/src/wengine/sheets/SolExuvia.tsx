import * as SolExuvia from '@genshin-optimizer/zzz/formula/meta/wengine/SolExuvia'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SolExuvia'
const [, ch] = trans('wengine', key)
const cond = SolExuvia.conditionals
const buff = SolExuvia.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('cond_eclipse'),
      metadata: cond.eclipse,
      fields: [fieldForBuff(buff.cond_ether_resIgn_)],
    },
  },
])

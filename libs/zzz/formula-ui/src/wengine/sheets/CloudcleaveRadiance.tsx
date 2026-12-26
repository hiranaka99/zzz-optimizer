import * as CloudcleaveRadiance from '@genshin-optimizer/zzz/formula/meta/wengine/CloudcleaveRadiance'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'CloudcleaveRadiance'
const [, ch] = trans('wengine', key)
const cond = CloudcleaveRadiance.conditionals
const buff = CloudcleaveRadiance.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_physical_resIgn_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('activatesEtherVeil'),
      metadata: cond.activatesEtherVeil,
      fields: [
        fieldForBuff(buff.cond_common_dmg_),
        fieldForBuff(buff.cond_crit_dmg_),
      ],
    },
  },
])

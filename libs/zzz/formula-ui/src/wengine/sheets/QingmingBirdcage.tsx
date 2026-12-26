import * as QingmingBirdcage from '@genshin-optimizer/zzz/formula/meta/wengine/QingmingBirdcage'
import dm from '@genshin-optimizer/zzz/stats/wengine/QingmingBirdcage'
import { cooldownField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'QingmingBirdcage'
const [, ch] = trans('wengine', key)
const cond = QingmingBirdcage.conditionals
const buff = QingmingBirdcage.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      metadata: cond.qingmingCompanionStacks,
      label: ch('cond'),
      fields: [
        fieldForBuff(buff.qingmingCompanionStacks_ether_dmg_),
        {
          title: ch('qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_'),
          fieldRef:
            buff.qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_.tag,
        },
        cooldownField(dm.duration),
      ],
    },
  },
])

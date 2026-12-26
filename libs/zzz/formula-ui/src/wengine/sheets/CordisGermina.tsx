import * as CordisGermina from '@genshin-optimizer/zzz/formula/meta/wengine/CordisGermina'
import { fieldForBuff, st, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'CordisGermina'
const [, ch] = trans('wengine', key)
const cond = CordisGermina.conditionals
const buff = CordisGermina.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_crit_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: st('uponHit.2', {
        val1: '$t(skills.basic)',
        val2: '$t(skills.exSpecial)',
      }),
      metadata: cond.basic_exSpecial_used,
      fields: [
        fieldForBuff(buff.cond_electric_dmg_),
        {
          title: ch('cond_basic_ult_defIgn_'),
          fieldRef: buff.cond_basic_ult_defIgn_.tag,
        },
      ],
    },
  },
])

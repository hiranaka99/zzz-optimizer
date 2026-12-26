import * as ChaosJazz from '@genshin-optimizer/zzz/formula/meta/disc/ChaosJazz'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'ChaosJazz'
const [, ch] = trans('disc', key)
const cond = ChaosJazz.conditionals
const buff = ChaosJazz.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.set4_passive_fire_dmg_),
        fieldForBuff(buff.set4_passive_electric_dmg_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.while_off_field,
        fields: [
          {
            title: ch('set4_off_field_exSpecial_assist_dmg_'),
            fieldRef: buff.set4_off_field_exSpecial_assist_dmg_.tag,
          },
        ],
      },
    },
  ],
})

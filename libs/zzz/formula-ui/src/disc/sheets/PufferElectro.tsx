import * as PufferElectro from '@genshin-optimizer/zzz/formula/meta/disc/PufferElectro'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'PufferElectro'
const [, ch] = trans('disc', key)
const cond = PufferElectro.conditionals
const buff = PufferElectro.buffs

export default discSheet(key, {
  4: [
    {
      type: 'fields',
      fields: [
        {
          title: 'Ultimate DMG', // TODO: L10n
          fieldRef: buff.set4_dmg_.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.launching_ult,
        fields: [fieldForBuff(buff.set4_cond_launching_ult_atk_)],
      },
    },
  ],
})

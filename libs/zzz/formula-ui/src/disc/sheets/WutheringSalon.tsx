import * as WutheringSalon from '@genshin-optimizer/zzz/formula/meta/disc/WutheringSalon'
import { fieldForBuff, st, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'WutheringSalon'
const [, ch] = trans('disc', key)
const cond = WutheringSalon.conditionals
const buff = WutheringSalon.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
        metadata: cond.exSpecialUsed,
        fields: [fieldForBuff(buff.set4_anomProf)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_windsweptTriggered'),
        metadata: cond.windsweptTriggered,
        fields: [fieldForBuff(buff.set4_common_dmg_)],
      },
    },
  ],
})

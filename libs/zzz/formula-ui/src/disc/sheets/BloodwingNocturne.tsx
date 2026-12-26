import * as BloodwingNocturne from '@genshin-optimizer/zzz/formula/meta/disc/BloodwingNocturne'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'BloodwingNocturne'
const cond = BloodwingNocturne.conditionals
const buff = BloodwingNocturne.buffs

export default discSheet(key, {
  2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set2)],
    },
  ],
  4: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.set4_crit_dmg_),
        fieldForBuff(buff.set4_dazeInc_),
      ],
    },
    {
      type: 'conditional',
      conditional: {
        metadata: cond.launchExSpecialOrChain,
        label: st('uponLaunch.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
        }),
        fields: [
          fieldForBuff(buff.set4_team_launchExSpecialOrChain_sharp_dmg_),
        ],
      },
    },
  ],
})

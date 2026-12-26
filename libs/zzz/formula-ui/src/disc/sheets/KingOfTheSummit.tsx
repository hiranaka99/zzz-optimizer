import * as KingOfTheSummit from '@genshin-optimizer/zzz/formula/meta/disc/KingOfTheSummit'
import { fieldForBuff, st } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'KingOfTheSummit'
const cond = KingOfTheSummit.conditionals
const buff = KingOfTheSummit.buffs

export default discSheet(key, {
  2: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.set2)],
    },
  ],
  4: [
    {
      type: 'conditional',
      conditional: {
        metadata: cond.launchExSpecialOrChain,
        label: st('uponLaunch.2', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
        }),
        fields: [fieldForBuff(buff.set4_team_launchExSpecialOrChain_crit_dmg_)],
      },
    },
  ],
})

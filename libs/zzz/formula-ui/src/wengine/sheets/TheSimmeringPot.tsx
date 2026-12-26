import * as TheSimmeringPot from '@genshin-optimizer/zzz/formula/meta/wengine/TheSimmeringPot'
import { fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'TheSimmeringPot'
const cond = TheSimmeringPot.conditionals
const buff = TheSimmeringPot.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.assistFollowUp)' }),
      metadata: cond.assistFollowUp,
      fields: [
        fieldForBuff(buff.cond_dazeInc_),
        fieldForBuff(buff.cond_common_dmg_),
      ],
    },
  },
])

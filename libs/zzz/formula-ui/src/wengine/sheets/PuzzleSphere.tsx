import * as PuzzleSphere from '@genshin-optimizer/zzz/formula/meta/wengine/PuzzleSphere'
import dm from '@genshin-optimizer/zzz/stats/wengine/PuzzleSphere'
import { durationField, fieldForBuff, st } from '../../util'
import { wengineSheet } from '../components'

const key = 'PuzzleSphere'
const cond = PuzzleSphere.conditionals
const buff = PuzzleSphere.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
      metadata: cond.launchingExSpecial,
      fields: [
        fieldForBuff(buff.launchingExSpecial_crit_dmg_),
        durationField(dm.duration),
      ],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: st('targetHpLe', { val: dm.hpThresh * 100 }),
      metadata: cond.targetHpBelow50,
      fields: [fieldForBuff(buff.targetHpBelow50_exSpecial_dmg_)],
    },
  },
])

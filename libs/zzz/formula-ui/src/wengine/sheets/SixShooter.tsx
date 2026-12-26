import * as SixShooter from '@genshin-optimizer/zzz/formula/meta/wengine/SixShooter'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'SixShooter'
const [, ch] = trans('wengine', key)
const cond = SixShooter.conditionals
const buff = SixShooter.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.charge,
      fields: [fieldForBuff(buff.exSpecial_daze_)],
    },
  },
])

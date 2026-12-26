import * as StreetSuperstar from '@genshin-optimizer/zzz/formula/meta/wengine/StreetSuperstar'
import { fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'StreetSuperstar'
const [, ch] = trans('wengine', key)
const cond = StreetSuperstar.conditionals
const buff = StreetSuperstar.buffs

export default wengineSheet(key, [
  {
    type: 'conditional',
    conditional: {
      label: ch('cond'),
      metadata: cond.charge,
      fields: [fieldForBuff(buff.cond_ult_dmg_)],
    },
  },
])

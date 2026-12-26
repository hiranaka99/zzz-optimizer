import * as TremorTrigramVessel from '@genshin-optimizer/zzz/formula/meta/wengine/TremorTrigramVessel'
import { trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'TremorTrigramVessel'
const [, ch] = trans('wengine', key)
const buff = TremorTrigramVessel.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [
      {
        title: ch('exSpecial_ult_dmg_'),
        fieldRef: buff.exSpecial_ult_dmg_.tag,
      },
    ],
  },
])

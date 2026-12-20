import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import * as PolarMetal from '@genshin-optimizer/zzz/formula/meta/disc/PolarMetal'
import { trans } from '../../util'
import { Set2Display, Set4Display } from '../components/SetDisplay'

const key: DiscSetKey = 'PolarMetal'
const [chg, ch] = trans('disc', key)
const icon = discDefIcon(key)
const cond = PolarMetal.conditionals
const buff = PolarMetal.buffs

const sheet: UISheet<'2' | '4'> = {
  2: {
    title: <Set2Display />,
    img: icon,
    documents: [
      {
        type: 'text',
        text: chg('desc2'),
      },
    ],
  },
  4: {
    title: <Set4Display />,
    img: icon,
    documents: [
      {
        type: 'text',
        text: chg('desc4'),
      },
      {
        type: 'conditional',
        conditional: {
          label: ch('set4_cond'),
          metadata: cond.freeze_shatter,
        },
      },
      {
        type: 'fields',
        fields: [
          {
            title: 'Basic Attack DMG', // TODO: L10n
            fieldRef: buff.set4_basic_dmg_.tag,
          },
          {
            title: 'Dash Attack DMG', // TODO: L10n
            fieldRef: buff.set4_dash_dmg_.tag,
          },
        ],
      },
    ],
  },
}
export default sheet

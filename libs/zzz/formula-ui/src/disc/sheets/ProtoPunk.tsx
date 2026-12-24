import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import * as ProtoPunk from '@genshin-optimizer/zzz/formula/meta/disc/ProtoPunk'
import { trans } from '../../util'
import { Set2Display, Set4Display } from '../components/SetDisplay'

const key: DiscSetKey = 'ProtoPunk'
const [chg, ch] = trans('disc', key)
const icon = discDefIcon(key)
const cond = ProtoPunk.conditionals
const buff = ProtoPunk.buffs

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
          metadata: cond.def_assist_or_evasive_assist,
          fields: [
            {
              title: ch('set4_cond_def_assist_or_evasive_assist_dmg_'),
              fieldRef: buff.set4_cond_def_assist_or_evasive_assist_dmg_.tag,
            },
          ],
        },
      },
    ],
  },
}
export default sheet

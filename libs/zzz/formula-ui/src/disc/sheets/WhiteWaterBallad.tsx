import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import * as WhiteWaterBallad from '@genshin-optimizer/zzz/formula/meta/disc/WhiteWaterBallad'
import { tagToTagField, trans } from '../../util'
import { Set2Display, Set4Display } from '../components/SetDisplay'

const key: DiscSetKey = 'WhiteWaterBallad'
const [chg, ch] = trans('disc', key)
const icon = discDefIcon(key)
const cond = WhiteWaterBallad.conditionals
const buff = WhiteWaterBallad.buffs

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
          label: ch('set4_cond_inEtherVeil'),
          metadata: cond.inEtherVeil,
          // An Ether Veil that is on in the squad also turns this buff on
          fields: [
            {
              title: ch('set4_inEtherVeil_crit_'),
              fieldRef: buff.set4_inEtherVeil_crit_.tag,
            },
          ],
        },
      },
      {
        type: 'conditional',
        conditional: {
          label: ch('set4_cond_activateExtendVeil'),
          metadata: cond.activateExtendVeil,
          fields: [
            tagToTagField(buff.set4_activateExtendVeil_crit_.tag),
            tagToTagField(buff.set4_atk_.tag),
          ],
        },
      },
    ],
  },
}
export default sheet

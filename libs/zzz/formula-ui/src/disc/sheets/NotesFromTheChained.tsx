import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import * as NotesFromTheChained from '@genshin-optimizer/zzz/formula/meta/disc/NotesFromTheChained'
import { tagToTagField, trans } from '../../util'
import { Set2Display, Set4Display } from '../components/SetDisplay'

const key: DiscSetKey = 'NotesFromTheChained'
const [chg, ch] = trans('disc', key)
const icon = discDefIcon(key)
const cond = NotesFromTheChained.conditionals
const buff = NotesFromTheChained.buffs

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
          label: ch('set4_cond_abloom'),
          metadata: cond.triggersAbloom,
          fields: [tagToTagField(buff.set4_anomProf.tag)],
        },
      },
      {
        type: 'conditional',
        conditional: {
          label: ch('set4_cond_freeze'),
          metadata: cond.triggersFreeze,
          fields: [
            {
              title: ch('set4_anomaly_disorder_buff_'),
              fieldRef: buff.set4_anomaly_disorder_buff_.tag,
            },
          ],
        },
      },
    ],
  },
}
export default sheet

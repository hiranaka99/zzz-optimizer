import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import * as BloodwingNocturne from '@genshin-optimizer/zzz/formula/meta/disc/BloodwingNocturne'
import { st, tagToTagField, trans } from '../../util'
import { Set2Display, Set4Display } from '../components/SetDisplay'

const key: DiscSetKey = 'BloodwingNocturne'
const [chg, _ch] = trans('disc', key)
const icon = discDefIcon(key)
const cond = BloodwingNocturne.conditionals
const buff = BloodwingNocturne.buffs

const sheet: UISheet<'2' | '4'> = {
  2: {
    title: <Set2Display />,
    img: icon,
    documents: [
      {
        type: 'text',
        text: chg('desc2'),
      },
      {
        type: 'fields',
        fields: [tagToTagField(buff.set2.tag)],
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
        type: 'fields',
        fields: [
          tagToTagField(buff.set4_crit_dmg_.tag),
          tagToTagField(buff.set4_dazeInc_.tag),
        ],
      },
      {
        type: 'conditional',
        conditional: {
          metadata: cond.launchExSpecialOrChain,
          label: st('uponLaunch.2', {
            val1: '$t(skills.exSpecial)',
            val2: '$t(skills.chain)',
          }),
          fields: [
            tagToTagField(buff.set4_team_launchExSpecialOrChain_sharp_dmg_.tag),
          ],
        },
      },
    ],
  },
}
export default sheet

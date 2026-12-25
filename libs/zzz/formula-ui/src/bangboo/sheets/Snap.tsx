import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import * as Snap from '@genshin-optimizer/zzz/formula/meta/bangboo/Snap'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { BangbooSkillWrapper } from '../components'
import type { BangbooUISheet } from '../consts'

const key: BangbooKey = 'Snap'
const [chg, ch] = trans('bangboo', key)
const cond = Snap.conditionals
const buff = Snap.buffs

const sheet: BangbooUISheet = {
  activeSkill: {
    title: chg('activeSkill.name'),
    img: bangbooAsset(key, 'icon'),
    documents: [
      {
        type: 'text',
        text: (
          <BangbooSkillWrapper skillKey="activeSkill">
            {(level) => chg(`activeSkill.descs.${level - 1}`)}
          </BangbooSkillWrapper>
        ),
      },
      {
        type: 'conditional',
        conditional: {
          label: ch('superstar'),
          metadata: cond.superstar,
          fields: [fieldForBuff(buff.superstar_common_dmg_)],
        },
      },
    ],
  },
}

export default sheet

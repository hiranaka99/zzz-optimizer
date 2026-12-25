import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import * as Knightboo from '@genshin-optimizer/zzz/formula/meta/bangboo/Knightboo'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { BangbooSkillWrapper } from '../components'
import type { BangbooUISheet } from '../consts'

const key: BangbooKey = 'Knightboo'
const [chg, ch] = trans('bangboo', key)
const cond = Knightboo.conditionals
const buff = Knightboo.buffs

const sheet: BangbooUISheet = {
  additionalAbility: {
    title: chg('additionalAbility.name'),
    img: bangbooAsset(key, 'icon'),
    documents: [
      {
        type: 'text',
        text: (
          <BangbooSkillWrapper skillKey="additionalAbility">
            {(level) => chg(`additionalAbility.descs.${level - 1}`)}
          </BangbooSkillWrapper>
        ),
      },
      {
        type: 'conditional',
        conditional: {
          label: ch('knightsStar'),
          metadata: cond.knightsStar,
          fields: [fieldForBuff(buff.knightsStar_atk)],
        },
      },
    ],
  },
}

export default sheet

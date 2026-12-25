import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import * as BiggestFan from '@genshin-optimizer/zzz/formula/meta/bangboo/BiggestFan'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { BangbooSkillWrapper } from '../components'
import type { BangbooUISheet } from '../consts'

const key: BangbooKey = 'BiggestFan'
const [chg] = trans('bangboo', key)
const buff = BiggestFan.buffs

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
      { type: 'fields', fields: [fieldForBuff(buff.atk)] },
    ],
  },
}

export default sheet

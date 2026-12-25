import { bangbooAsset } from '@genshin-optimizer/zzz/assets/bangboos'
import type { BangbooKey } from '@genshin-optimizer/zzz/consts'
import * as Sleepwalkerboo from '@genshin-optimizer/zzz/formula/meta/bangboo/Sleepwalkerboo'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { BangbooSkillWrapper } from '../components'
import type { BangbooUISheet } from '../consts'

const key: BangbooKey = 'Sleepwalkerboo'
const [chg] = trans('bangboo', key)
const buff = Sleepwalkerboo.buffs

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
      { type: 'fields', fields: [fieldForBuff(buff.indep_dmg_)] },
    ],
  },
}

export default sheet

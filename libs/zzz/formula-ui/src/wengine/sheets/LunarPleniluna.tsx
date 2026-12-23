import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as LunarPleniluna from '@genshin-optimizer/zzz/formula/meta/wengine/LunarPleniluna'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'LunarPleniluna'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const buff = LunarPleniluna.buffs

const sheet: UISheetElement = {
  title: chg('phase'),
  img: icon,
  documents: [
    {
      type: 'text',
      text: (
        <PhaseWrapper wKey={key}>
          {(phase) => chg(`phaseDescs.${phase - 1}`)}
        </PhaseWrapper>
      ),
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('basic_dash_dodgeCounter_dmg_'),
          fieldRef: buff.basic_dash_dodgeCounter_dmg_.tag,
        },
      ],
    },
  ],
}

export default sheet

import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as TremorTrigramVessel from '@genshin-optimizer/zzz/formula/meta/wengine/TremorTrigramVessel'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'TremorTrigramVessel'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const buff = TremorTrigramVessel.buffs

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
          title: ch('exSpecial_ult_dmg_'),
          fieldRef: buff.exSpecial_ult_dmg_.tag,
        },
      ],
    },
  ],
}

export default sheet

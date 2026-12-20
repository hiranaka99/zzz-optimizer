import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as RainforestGourmet from '@genshin-optimizer/zzz/formula/meta/wengine/RainforestGourmet'
import dm from '@genshin-optimizer/zzz/stats/wengine/RainforestGourmet'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'RainforestGourmet'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = RainforestGourmet.conditionals
const buff = RainforestGourmet.buffs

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
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.energyConsumed,
        fields: [
          tagToTagField(buff.atk_.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
        ],
      },
    },
  ],
}

export default sheet

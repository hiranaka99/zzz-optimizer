import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as SharpenedStinger from '@genshin-optimizer/zzz/formula/meta/wengine/SharpenedStinger'
import dm from '@genshin-optimizer/zzz/stats/wengine/SharpenedStinger'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'SharpenedStinger'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = SharpenedStinger.conditionals
const buff = SharpenedStinger.buffs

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
        metadata: cond.predatoryInstinct,
        fields: [
          tagToTagField(buff.physical_dmg_.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
        ],
      },
    },
    {
      type: 'fields',
      fields: [tagToTagField(buff.anomBuildup_.tag)],
    },
  ],
}

export default sheet

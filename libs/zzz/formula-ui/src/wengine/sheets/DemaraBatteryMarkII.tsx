import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as DemaraBatteryMarkII from '@genshin-optimizer/zzz/formula/meta/wengine/DemaraBatteryMarkII'
import dm from '@genshin-optimizer/zzz/stats/wengine/DemaraBatteryMarkII'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'DemaraBatteryMarkII'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = DemaraBatteryMarkII.conditionals
const buff = DemaraBatteryMarkII.buffs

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
      fields: [tagToTagField(buff.passive_electric_dmg_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.dodgeCounterOrAssistHit,
        fields: [
          tagToTagField(buff.enerGenRate_.tag),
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

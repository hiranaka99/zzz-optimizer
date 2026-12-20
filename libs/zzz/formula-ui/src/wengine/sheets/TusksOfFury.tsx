import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as TusksOfFury from '@genshin-optimizer/zzz/formula/meta/wengine/TusksOfFury'
import dm from '@genshin-optimizer/zzz/stats/wengine/TusksOfFury'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'TusksOfFury'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = TusksOfFury.conditionals
const buff = TusksOfFury.buffs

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
      fields: [tagToTagField(buff.passive_shield_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.interrupt_perfdodge,
        fields: [
          tagToTagField(buff.cond_dmg_.tag),
          tagToTagField(buff.daze_.tag),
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

import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as TheRestrained from '@genshin-optimizer/zzz/formula/meta/wengine/TheRestrained'
import dm from '@genshin-optimizer/zzz/stats/wengine/TheRestrained'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'TheRestrained'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = TheRestrained.conditionals
const buff = TheRestrained.buffs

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
        metadata: cond.dmg_daze_,
        fields: [
          tagToTagField(buff.basic_dmg_.tag),
          tagToTagField(buff.basic_daze_.tag),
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

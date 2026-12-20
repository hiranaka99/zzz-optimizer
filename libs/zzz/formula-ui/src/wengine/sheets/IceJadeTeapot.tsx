import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as IceJadeTeapot from '@genshin-optimizer/zzz/formula/meta/wengine/IceJadeTeapot'
import dm from '@genshin-optimizer/zzz/stats/wengine/IceJadeTeapot'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'IceJadeTeapot'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = IceJadeTeapot.conditionals
const buff = IceJadeTeapot.buffs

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
        metadata: cond.teariffic,
        fields: [
          tagToTagField(buff.impact_.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
          tagToTagField(buff.common_dmg_.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.teamBuffDuration,
          },
        ],
      },
    },
  ],
}

export default sheet

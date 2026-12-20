import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as IdentityBase from '@genshin-optimizer/zzz/formula/meta/wengine/IdentityBase'
import dm from '@genshin-optimizer/zzz/stats/wengine/IdentityBase'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'IdentityBase'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = IdentityBase.conditionals
const buff = IdentityBase.buffs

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
        metadata: cond.equipperAttacked,
        fields: [
          tagToTagField(buff.def_.tag),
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

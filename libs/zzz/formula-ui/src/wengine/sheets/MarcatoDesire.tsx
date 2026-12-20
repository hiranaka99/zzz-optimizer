import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as MarcatoDesire from '@genshin-optimizer/zzz/formula/meta/wengine/MarcatoDesire'
import dm from '@genshin-optimizer/zzz/stats/wengine/MarcatoDesire'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'MarcatoDesire'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = MarcatoDesire.conditionals
const buff = MarcatoDesire.buffs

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
        label: ch('cond1'),
        metadata: cond.exSpecialOrChainHitsEnemy,
        fields: [
          tagToTagField(buff.atk_.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond2'),
        metadata: cond.attributeAnomalyInflicted,
      },
    },
  ],
}

export default sheet

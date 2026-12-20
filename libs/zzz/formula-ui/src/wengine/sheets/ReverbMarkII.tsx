import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as ReverbMarkII from '@genshin-optimizer/zzz/formula/meta/wengine/ReverbMarkII'
import dm from '@genshin-optimizer/zzz/stats/wengine/ReverbMarkII'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'ReverbMarkII'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = ReverbMarkII.conditionals
const buff = ReverbMarkII.buffs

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
        metadata: cond.exSpecialOrChainUsed,
        fields: [
          tagToTagField(buff.anomMas.tag),
          tagToTagField(buff.anomProf.tag),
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

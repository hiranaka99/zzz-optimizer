import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as DrillRigRedAxis from '@genshin-optimizer/zzz/formula/meta/wengine/DrillRigRedAxis'
import dm from '@genshin-optimizer/zzz/stats/wengine/DrillRigRedAxis'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'DrillRigRedAxis'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = DrillRigRedAxis.conditionals
const buff = DrillRigRedAxis.buffs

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
          {
            title: ch('basic_dash_electric_dmg_'),
            fieldRef: buff.basic_dash_electric_dmg_.tag,
          },
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
          {
            title: 'Cooldown', // TODO: L10n,
            fieldValue: dm.cooldown,
          },
        ],
      },
    },
  ],
}

export default sheet

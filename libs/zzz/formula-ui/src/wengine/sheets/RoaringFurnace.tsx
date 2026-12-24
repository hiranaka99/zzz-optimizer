import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as RoaringFurnace from '@genshin-optimizer/zzz/formula/meta/wengine/RoaringFurnace'
import dm from '@genshin-optimizer/zzz/stats/wengine/RoaringFurnace'
import { st, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'RoaringFurnace'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = RoaringFurnace.conditionals
const buff = RoaringFurnace.buffs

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
      fields: [
        {
          title: ch('exSpecial_chain_ult_dazeInc_'),
          fieldRef: buff.exSpecial_chain_ult_dazeInc_.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        metadata: cond.chainOrUlt,
        label: ch('cond'),
        fields: [
          {
            title: ch('team_chainOrUlt_common_dmg_'),
            fieldRef: buff.team_chainOrUlt_common_dmg_.tag,
          },
          {
            title: st('duration'),
            fieldValue: dm.duration,
          },
        ],
      },
    },
  ],
}

export default sheet

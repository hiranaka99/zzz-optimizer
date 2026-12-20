import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as CinderCobalt from '@genshin-optimizer/zzz/formula/meta/wengine/CinderCobalt'
import dm from '@genshin-optimizer/zzz/stats/wengine/CinderCobalt'
import { st, tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'CinderCobalt'
const [chg] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = CinderCobalt.conditionals
const buff = CinderCobalt.buffs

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
        label: st('enterCombatOrSwitchIn'),
        metadata: cond.enteringCombatOrSwitchingIn,
        fields: [
          tagToTagField(buff.enteringCombatOrSwitchingIn_atk_.tag),
          {
            title: st('duration'),
            fieldValue: dm.duration,
          },
          {
            title: st('cd'),
            fieldValue: dm.cd,
          },
        ],
      },
    },
  ],
}

export default sheet

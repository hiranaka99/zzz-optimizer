import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as UnfetteredGameBall from '@genshin-optimizer/zzz/formula/meta/wengine/UnfetteredGameBall'
import dm from '@genshin-optimizer/zzz/stats/wengine/UnfetteredGameBall'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'UnfetteredGameBall'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = UnfetteredGameBall.conditionals
const buff = UnfetteredGameBall.buffs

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
        metadata: cond.anomaly_counter,
        fields: [
          { title: ch('cond_crit_'), fieldRef: buff.cond_crit_.tag },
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

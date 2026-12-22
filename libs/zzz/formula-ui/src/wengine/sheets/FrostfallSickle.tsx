import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as FrostfallSickle from '@genshin-optimizer/zzz/formula/meta/wengine/FrostfallSickle'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'FrostfallSickle'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = FrostfallSickle.conditionals
const buff = FrostfallSickle.buffs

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
        metadata: cond.specialUsed,
        fields: [
          tagToTagField(buff.cond_ice_dmg_.tag),
          tagToTagField(buff.cond_abloom_buff_.tag),
        ],
      },
    },
  ],
}

export default sheet

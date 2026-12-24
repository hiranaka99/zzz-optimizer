import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as HeartstringNocturne from '@genshin-optimizer/zzz/formula/meta/wengine/HeartstringNocturne'
import dm from '@genshin-optimizer/zzz/stats/wengine/HeartstringNocturne'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'HeartstringNocturne'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = HeartstringNocturne.conditionals
const buff = HeartstringNocturne.buffs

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
      fields: [tagToTagField(buff.passive_crit_dmg_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.heartstring,
        fields: [
          {
            title: ch('chain_ult_resIgn_fire_'),
            fieldRef: buff.chain_ult_resIgn_fire_.tag,
          },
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

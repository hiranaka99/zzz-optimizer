import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as RiotSuppressorMarkVI from '@genshin-optimizer/zzz/formula/meta/wengine/RiotSuppressorMarkVI'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'RiotSuppressorMarkVI'
const [chg, ch] = trans('wengine', key)
const cond = RiotSuppressorMarkVI.conditionals
const buff = RiotSuppressorMarkVI.buffs

const sheet: UISheetElement = {
  title: chg('phase'),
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
      fields: [tagToTagField(buff.passive_crit_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.charge,
        fields: [
          {
            title: ch('basic_dash_ether_dmg_'),
            fieldRef: buff.basic_dash_ether_dmg_.tag,
          },
        ],
      },
    },
  ],
}

export default sheet

import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as StreetSuperstar from '@genshin-optimizer/zzz/formula/meta/wengine/StreetSuperstar'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'StreetSuperstar'
const [chg, ch] = trans('wengine', key)
const cond = StreetSuperstar.conditionals
const buff = StreetSuperstar.buffs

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
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.charge,
        fields: [tagToTagField(buff.cond_ult_dmg_.tag)],
      },
    },
  ],
}

export default sheet

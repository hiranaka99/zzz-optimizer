import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as FlightOfFancy from '@genshin-optimizer/zzz/formula/meta/wengine/FlightOfFancy'
import dm from '@genshin-optimizer/zzz/stats/wengine/FlightOfFancy'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'FlightOfFancy'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = FlightOfFancy.conditionals
const buff = FlightOfFancy.buffs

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
      fields: [tagToTagField(buff.anomBuildup_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.etherDmg,
        fields: [
          tagToTagField(buff.etherDmg_anomProf.tag),
          {
            title: 'Duration', // TODO: L10n,
            fieldValue: dm.duration,
          },
          {
            title: 'Cooldown', // TODO: L10n,
            fieldValue: dm.cd,
          },
        ],
      },
    },
  ],
}

export default sheet

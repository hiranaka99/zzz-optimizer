import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as PeacekeeperSpecialized from '@genshin-optimizer/zzz/formula/meta/wengine/PeacekeeperSpecialized'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'PeacekeeperSpecialized'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = PeacekeeperSpecialized.conditionals
const buff = PeacekeeperSpecialized.buffs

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
        metadata: cond.shielded,
        fields: [tagToTagField(buff.enerRegen.tag)],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('passive_exSpecial_assistFollowUp_anomBuildup_'),
          fieldRef: buff.passive_exSpecial_assistFollowUp_anomBuildup_.tag,
        },
      ],
    },
  ],
}

export default sheet

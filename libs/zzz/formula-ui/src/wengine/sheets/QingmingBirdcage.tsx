import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as QingmingBirdcage from '@genshin-optimizer/zzz/formula/meta/wengine/QingmingBirdcage'
import dm from '@genshin-optimizer/zzz/stats/wengine/QingmingBirdcage'
import { st, tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'QingmingBirdcage'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = QingmingBirdcage.conditionals
const buff = QingmingBirdcage.buffs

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
      fields: [tagToTagField(buff.crit_.tag)],
    },
    {
      type: 'conditional',
      conditional: {
        metadata: cond.qingmingCompanionStacks,
        label: ch('cond'),
        fields: [
          tagToTagField(buff.qingmingCompanionStacks_ether_dmg_.tag),
          {
            title: ch('qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_'),
            fieldRef:
              buff.qingmingCompanionStacks_ult_exSpecial_ether_sheer_dmg_.tag,
          },
          {
            title: st('cd'),
            fieldValue: dm.duration,
          },
        ],
      },
    },
  ],
}

export default sheet

import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as WeepingCradle from '@genshin-optimizer/zzz/formula/meta/wengine/WeepingCradle'
import dm from '@genshin-optimizer/zzz/stats/wengine/WeepingCradle'
import { tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'WeepingCradle'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = WeepingCradle.conditionals
const buff = WeepingCradle.buffs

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
        label: ch('cond_offField'),
        metadata: cond.offField,
        fields: [tagToTagField(buff.cond_enerRegen.tag)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond_atk'),
        metadata: cond.attack,
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond_stacks'),
        metadata: cond.stacks,
        fields: [
          { title: ch('cond_dmg_'), fieldRef: buff.cond_dmg_.tag },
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

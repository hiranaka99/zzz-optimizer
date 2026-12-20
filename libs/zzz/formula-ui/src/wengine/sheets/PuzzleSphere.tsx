import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as PuzzleSphere from '@genshin-optimizer/zzz/formula/meta/wengine/PuzzleSphere'
import dm from '@genshin-optimizer/zzz/stats/wengine/PuzzleSphere'
import { st, tagToTagField, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'PuzzleSphere'
const [chg] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = PuzzleSphere.conditionals
const buff = PuzzleSphere.buffs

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
        label: st('uponLaunch.1', { val1: '$t(skills.exSpecial)' }),
        metadata: cond.launchingExSpecial,
        fields: [
          tagToTagField(buff.launchingExSpecial_crit_dmg_.tag),
          {
            title: st('duration'),
            fieldValue: dm.duration,
          },
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: st('targetHpLe', { val: dm.hpThresh * 100 }),
        metadata: cond.targetHpBelow50,
        fields: [tagToTagField(buff.targetHpBelow50_exSpecial_dmg_.tag)],
      },
    },
  ],
}

export default sheet

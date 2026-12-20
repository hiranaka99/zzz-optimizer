import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as IridescentStarsong from '@genshin-optimizer/zzz/formula/meta/wengine/IridescentStarsong'
import dm from '@genshin-optimizer/zzz/stats/wengine/IridescentStarsong'
import { fieldForBuff } from '../../char/sheetUtil'
import { st, trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'IridescentStarsong'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = IridescentStarsong.conditionals
const buff = IridescentStarsong.buffs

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
      fields: [fieldForBuff(buff.passive_shield_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('shieldGranted'),
        metadata: cond.shieldGranted,
        fields: [
          fieldForBuff(buff.cond_laceration_dmg_),
          {
            title: st('duration'),
            fieldValue: dm.lacerationDuration,
          },
          {
            title: ch('maxDuration'),
            fieldValue: dm.lacerationMaxDuration,
          },
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('aftershock'),
        metadata: cond.aftershock,
        fields: [
          fieldForBuff(buff.cond_common_dmg_),
          {
            title: st('duration'),
            fieldValue: dm.dmgDuration,
          },
        ],
      },
    },
  ],
}

export default sheet

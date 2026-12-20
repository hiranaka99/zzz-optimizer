import type { UISheetElement } from '@genshin-optimizer/game-opt/sheet-ui'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import * as OdeOfResurrectedWings from '@genshin-optimizer/zzz/formula/meta/wengine/OdeOfResurrectedWings'
import { fieldForBuff } from '../../char/sheetUtil'
import { trans } from '../../util'
import { PhaseWrapper } from '../components'

const key: WengineKey = 'OdeOfResurrectedWings'
const [chg, ch] = trans('wengine', key)
const icon = wengineAsset(key, 'icon')
const cond = OdeOfResurrectedWings.conditionals
const buff = OdeOfResurrectedWings.buffs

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
      fields: [fieldForBuff(buff.passive_anomProf)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('cond'),
        metadata: cond.refringeTriggered,
        fields: [
          fieldForBuff(buff.cond_anomaly_buff_),
          fieldForBuff(buff.cond_common_dmg_),
        ],
      },
    },
    {
      type: 'conditional',
      conditional: {
        metadata: cond.luminizeBuildup,
        label: (_, value) =>
          ch(`buildup.${cond.luminizeBuildup.list[value - 1] ?? 'default'}`),
      },
    },
    { type: 'text', text: ch('buildupNote') },
  ],
}

export default sheet

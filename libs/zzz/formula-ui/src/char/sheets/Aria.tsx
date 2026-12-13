import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from '../../hooks/useZzzCalcContext'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const buff = Aria.buffs

const extension = read(buff.ability_corruptionExtension.tag, undefined)

function CollaborativeStage() {
  const calc = useZzzCalcContext()
  return ch(calc?.compute(extension).val ? 'stageActive' : 'stageInactive')
}

const sheet = createBaseSheet(key, {
  ability: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('ability_corruptionExtension'),
          subtitle: <CollaborativeStage />,
          fieldRef: buff.ability_corruptionExtension.tag,
          unit: 's',
          showZero: true,
        },
      ],
    },
  ],
})

export default sheet

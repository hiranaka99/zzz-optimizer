import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Norma } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Norma'
const [, ch] = trans('char', key)
const buff = Norma.buffs

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag }
}

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [
        buffField('core_crit_dmg_'),
        buffField('core_dazeInc_'),
        buffField('core_atk'),
      ],
    },
  ],
})

export default sheet

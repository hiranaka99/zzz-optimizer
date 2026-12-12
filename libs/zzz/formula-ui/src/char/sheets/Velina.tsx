import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Velina } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const buff = Velina.buffs

function breezeField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [breezeField('core_common_dmg_'), breezeField('core_anomMas')],
    },
  ],
})

export default sheet

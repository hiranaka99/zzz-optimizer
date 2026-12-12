import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Velina } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const buff = Velina.buffs

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [buffField('core_common_dmg_'), buffField('core_anomMas')],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('windswept'),
        metadata: anomalyMeta.conditionals.windswept,
      },
    },
  ],
  ability: [{ type: 'fields', fields: [buffField('ability_windswept_buff_')] }],
  m1: [{ type: 'fields', fields: [buffField('m1_windAnomaly_resIgn_')] }],
})

export default sheet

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
  m6: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m6_wind_anomBuildup_'),
          fieldRef: buff.m6_wind_anomBuildup_.tag,
          showZero: true,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('previousWindsweptSeconds'),
        metadata: Velina.conditionals.previousWindsweptSeconds,
        fields: [
          {
            title: ch('m6_windswept_buff_'),
            fieldRef: buff.m6_windswept_buff_.tag,
            toFixed: 2,
            showZero: true,
          },
        ],
      },
    },
  ],
})

export default sheet

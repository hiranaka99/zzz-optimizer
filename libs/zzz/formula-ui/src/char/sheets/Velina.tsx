import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Velina } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Velina'
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const cond = Velina.conditionals
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const buff = Velina.buffs

const sheet = createBaseSheet(key, {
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
        metadata: cond.previousWindsweptSeconds,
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

import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Velina } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'
import { vortexAttributionDocument } from '../vortexAttribution'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const cond = Velina.conditionals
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
    vortexAttributionDocument,
    {
      type: 'conditional',
      conditional: {
        label: ch('spendWindbite'),
        metadata: cond.spendWindbite,
        fields: [buffField('core_windbiteMult_')],
      },
    },
    { type: 'text', text: ch('eyeOfTheStormNote') },
  ],
  ability: [
    {
      type: 'fields',
      fields: [
        buffField('ability_windswept_buff_'),
        buffField('ability_vortex_buff_'),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        buffField('m1_windAnomaly_resIgn_'),
        buffField('m1_vortex_resIgn_'),
      ],
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialAtk', {
          duration: mappedStats.char[key].m4.duration,
        }),
        metadata: cond.exSpecialAtk,
        fields: [{ title: ch('m4_atk_'), fieldRef: buff.m4_atk_.tag }],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('windBuildupAtk'),
        metadata: cond.windBuildupAtk,
        fields: [
          { title: ch('m4_buildup_atk_'), fieldRef: buff.m4_buildup_atk_.tag },
        ],
      },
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

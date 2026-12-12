import {
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Velina } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const cond = Velina.conditionals
const buff = Velina.buffs
const core = mappedStats.char[key].core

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
    ...allAttributeAnomalyKeys.map((attribute) => {
      const label = `$t(sheet:attributes.${attribute})`
      return {
        type: 'conditional' as const,
        conditional: {
          label: ch('cycloneHit', {
            attribute: label,
            duration:
              attribute === 'wind'
                ? core.windResDuration
                : core.tintResDuration,
          }),
          metadata: cond[`cyclone_${attribute}`],
          fields: [
            {
              title: ch('cycloneRes', { attribute: label }),
              fieldRef: buff[`core_${attribute}_anomBuildupRes_`].tag,
              showZero: false,
            },
          ],
        },
      }
    }),
  ],
  ability: [{ type: 'fields', fields: [buffField('ability_windswept_buff_')] }],
  m1: [{ type: 'fields', fields: [buffField('m1_windAnomaly_resIgn_')] }],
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
})

export default sheet

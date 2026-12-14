import {
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Velina } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { sharedTargetDocument } from '../../teammate/teamBuffDocuments'
import { trans } from '../../util'
import {
  contaminatedAttributeDocument,
  windsweptDirectDmgField,
} from '../anomalyDocuments'
import { createBaseSheet } from '../sheetUtil'
import { windAbloomDocument } from '../velinaAbloom'
import { vortexAttributionDocument } from '../vortexAttribution'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const cond = Velina.conditionals
const buff = Velina.buffs
const core = mappedStats.char[key].core

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

const sheet = createBaseSheet(key, {
  // The 3.4 char_Velina_gen special entries have names but empty descriptions.
  headerOnlyAbilities: ['SweepingCyclone', 'CondensedCyclone'],
  perSkillAbility: {
    special: {
      SweepingCyclone: [
        {
          type: 'conditional',
          conditional: {
            label: (_, value) => {
              const tint = cond.chromaticTint.list[value - 1]
              return tint
                ? ch('chromaticTint', {
                    attribute: `$t(sheet:attributes.${tint})`,
                  })
                : ch('noTint')
            },
            metadata: cond.chromaticTint,
          },
        },
        { type: 'text', text: ch('lumifluxNote') },
      ],
    },
  },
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
        fields: [windsweptDirectDmgField],
      },
    },
    contaminatedAttributeDocument,
    { type: 'text', text: ch('contributionNote') },
    windAbloomDocument,
    sharedTargetDocument(vortexAttributionDocument),
    sharedTargetDocument({
      type: 'conditional',
      conditional: {
        label: ch('spendWindbite'),
        metadata: cond.spendWindbite,
        fields: [buffField('core_windbiteMult_')],
      },
    }),
    { type: 'text', text: ch('eyeOfTheStormNote') },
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
  ability: [
    {
      type: 'fields',
      fields: [
        buffField('ability_windswept_buff_'),
        buffField('ability_sweeping_dazeInc_'),
        buffField('ability_sweeping_anomBuildup_'),
      ],
    },
    sharedTargetDocument({
      type: 'fields',
      fields: [buffField('ability_vortex_buff_')],
    }),
  ],
  m1: [
    sharedTargetDocument({
      type: 'fields',
      fields: [
        buffField('m1_windAnomaly_resIgn_'),
        buffField('m1_vortex_resIgn_'),
      ],
    }),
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

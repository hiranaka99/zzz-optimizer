import { NumberInputLazy } from '@genshin-optimizer/common/ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import * as Velina from '@genshin-optimizer/zzz/formula/meta/char/Velina'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
import dm from '@genshin-optimizer/zzz/stats/char/Velina'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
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
const core = dm.core

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

// Keep the old 0/1 selections as endpoints while accepting precise percentages.
function WindBuildupShare() {
  const { t } = useTranslation('char_Velina')
  const { sheet, name } = cond.windBuildupAtk
  const setConditional = useContext(SetConditionalContext)
  const share =
    useContext(ConditionalValuesContext).find(
      (c) =>
        c.sheet === sheet &&
        c.condKey === name &&
        c.src === key &&
        c.dst === null
    )?.condValue ?? 0
  return (
    <NumberInputLazy
      float
      size="small"
      sx={{ width: '12ch' }}
      slotProps={{
        htmlInput: {
          min: 0,
          max: 100,
          inputMode: 'decimal',
          'aria-label': t(name),
        },
      }}
      value={Number((share * 100).toFixed(8))}
      onChange={(percent) =>
        setConditional(sheet, name, key, null, percent / 100)
      }
    />
  )
}

const sheet = createBaseSheet(key, dm, {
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
    sharedTargetDocument(
      {
        type: 'conditional',
        conditional: {
          label: ch('spendWindbite'),
          metadata: cond.spendWindbite,
          fields: [buffField('core_windbiteMult_')],
        },
      },
      { needsStats: true }
    ),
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
    sharedTargetDocument(
      {
        type: 'fields',
        fields: [buffField('ability_vortex_buff_')],
      },
      { needsStats: true }
    ),
  ],
  m1: [
    sharedTargetDocument(
      {
        type: 'fields',
        fields: [
          buffField('m1_windAnomaly_resIgn_'),
          buffField('m1_vortex_resIgn_'),
        ],
      },
      { needsStats: true }
    ),
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialAtk', {
          duration: dm.m4.duration,
        }),
        metadata: cond.exSpecialAtk,
        fields: [{ title: ch('m4_atk_'), fieldRef: buff.m4_atk_.tag }],
      },
    },
    {
      type: 'fields',
      fields: [
        {
          title: ch('windBuildupAtk'),
          fieldValue: <WindBuildupShare />,
          metadata: cond.windBuildupAtk,
        },
        { ...buffField('m4_buildup_atk_'), toFixed: 2 },
      ],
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

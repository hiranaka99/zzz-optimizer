import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { anomalyMeta, Velina } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Velina'
const [, ch] = trans('char', key)
const cond = Velina.conditionals
const buff = Velina.buffs

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    special: {
      SweepingCyclone: [
        {
          type: 'conditional',
          conditional: {
            label: (_, value) =>
              ch(
                `chromaticTint.${cond.chromaticTint.list[value - 1] ?? 'none'}`
              ),
            metadata: cond.chromaticTint,
          },
        },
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
      },
    },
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
  ],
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

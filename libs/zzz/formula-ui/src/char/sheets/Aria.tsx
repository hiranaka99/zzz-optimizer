import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { useZzzCalcContext } from '../../hooks/useZzzCalcContext'
import { trans } from '../../util'
import { AriaAbloomStatus } from '../AriaAbloomStatus'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const cond = Aria.conditionals
const buff = Aria.buffs

const extension = read(buff.ability_corruptionExtension.tag, undefined)

function CollaborativeStage() {
  const calc = useZzzCalcContext()
  return ch(calc?.compute(extension).val ? 'stageActive' : 'stageInactive')
}

const sheet = createBaseSheet(key, {
  core: [{ type: 'fields', fields: [fieldForBuff(buff.core_anomProf)] }],
  ability: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('ability_corruptionExtension'),
          subtitle: <CollaborativeStage />,
          fieldRef: buff.ability_corruptionExtension.tag,
          unit: 's',
          showZero: true,
        },
      ],
    },
  ],
  perSkillAbility: {
    basic: {
      BasicAttackPerfectPitch: [
        {
          type: 'conditional',
          conditional: {
            label: (_, stacks) => ch('fandomPower', { stacks }),
            metadata: cond.fandomPower,
            fields: [
              {
                title: ch('fandomPower_anomBuildup_'),
                fieldRef: buff.fandomPower_anomBuildup_.tag,
                showZero: true,
              },
            ],
          },
        },
        { type: 'text', text: ch('coordinatedHit') },
        { type: 'text', text: <AriaAbloomStatus /> },
        {
          type: 'fields',
          fields: [
            {
              title: ch('perfectPitchAbloomShare'),
              fieldRef: buff.perfectPitchAbloomShare.tag,
              toFixed: 2,
              showZero: false,
            },
            {
              title: ch('perfectPitchAbloomDmg'),
              fieldRef: Aria.formulas.perfectPitchAbloomDmg.tag,
              showZero: false,
            },
          ],
        },
      ],
    },
    chain: {
      Ultimate100Energy: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeil', mappedStats.char[key].etherVeil),
            metadata: cond.etherVeil,
            fields: [fieldForBuff(buff.etherVeil_atk)],
          },
        },
      ],
    },
  },
  m1: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('m1_ether_anomBuildupResIgn_'),
          fieldRef: buff.m1_ether_anomBuildupResIgn_.tag,
        },
        { title: ch('m1_abloomCrit_'), fieldRef: buff.m1_abloomCrit_.tag },
        {
          title: ch('m1_abloomCritDmg_'),
          fieldRef: buff.m1_abloomCritDmg_.tag,
        },
      ],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('momentOfDelusion'),
        metadata: cond.momentOfDelusion,
        fields: [{ title: ch('m2_defIgn_'), fieldRef: buff.m2_defIgn_.tag }],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        { title: ch('m6_ether_dmg_'), fieldRef: buff.m6_ether_dmg_.tag },
      ],
    },
  ],
})

export default sheet

import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Aria from '@genshin-optimizer/zzz/formula/meta/char/Aria'
import dm from '@genshin-optimizer/zzz/stats/char/Aria'
import { useZzzCalcContext } from '../../hooks/useZzzCalcContext'
import { fieldForBuff, trans } from '../../util'
import { AriaAbloomStatus } from '../AriaAbloomStatus'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const cond = Aria.conditionals
const buff = Aria.buffs

const extension = read(buff.ability_corruptionExtension.tag)

function CollaborativeStage() {
  const calc = useZzzCalcContext()
  return ch(calc?.compute(extension).val ? 'stageActive' : 'stageInactive')
}

const sheet = createBaseSheet(key, dm, {
  core: [{ type: 'fields', fields: [fieldForBuff(buff.core_anomProf)] }],
  ability: [
    {
      type: 'fields',
      fields: [
        {
          ...agentField(buff.ability_corruptionExtension),
          subtitle: <CollaborativeStage />,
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
              { ...agentField(buff.fandomPower_anomBuildup_), showZero: true },
            ],
          },
        },
        { type: 'text', text: ch('coordinatedHit') },
        { type: 'text', text: <AriaAbloomStatus /> },
        {
          type: 'fields',
          fields: [
            {
              ...agentField(buff.perfectPitchAbloomShare),
              toFixed: 2,
              showZero: false,
            },
            {
              ...agentField(Aria.formulas.perfectPitchAbloomDmg),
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
            label: ch('etherVeil', dm.etherVeil),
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
        agentField(buff.m1_ether_anomBuildupResIgn_),
        agentField(buff.m1_abloomCrit_),
        agentField(buff.m1_abloomCritDmg_),
      ],
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('momentOfDelusion'),
        metadata: cond.momentOfDelusion,
        fields: [agentField(buff.m2_defIgn_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [agentField(buff.m6_ether_dmg_)],
    },
  ],
})

export default sheet

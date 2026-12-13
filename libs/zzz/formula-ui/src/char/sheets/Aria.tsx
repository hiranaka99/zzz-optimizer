import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const cond = Aria.conditionals
const buff = Aria.buffs

const sheet = createBaseSheet(key, {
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
      ],
    },
  ],
})

export default sheet

import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const cond = Aria.conditionals
const buff = Aria.buffs

const sheet = createBaseSheet(key, {
  core: [{ type: 'fields', fields: [fieldForBuff(buff.core_anomProf)] }],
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
      ],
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

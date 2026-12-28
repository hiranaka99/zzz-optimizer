import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Sunna from '@genshin-optimizer/zzz/formula/meta/char/Sunna'
import dm from '@genshin-optimizer/zzz/stats/char/Sunna'
import { trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sunna'
const [, ch] = trans('char', key)
const buff = Sunna.buffs

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      EXSpecialAttackSpecialPhotographyTechnique: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeil', dm.etherVeil),
            metadata: Sunna.conditionals.etherVeil,
            fields: [agentField(buff.etherVeil_atk)],
          },
        },
      ],
    },
    chain: {
      UltimateSmashItAll: [
        {
          type: 'fields',
          fields: [agentField(Sunna.formulas.ultimate_heal)],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('angelicChordination', {
          duration: dm.core.duration,
        }),
        metadata: Sunna.conditionals.angelicChordination,
        fields: [agentField(buff.core_atk)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('daydreamersCounterpoint', { duration: dm.ability.duration }),
        metadata: Sunna.conditionals.daydreamersCounterpoint,
        fields: [agentField(buff.ability_stun_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('catsGazeStacks', { duration: dm.m1.duration }),
        badge: (_, stacks) => stacks || null,
        metadata: Sunna.conditionals.catsGazeStacks,
        fields: [agentField(buff.m1_defRed_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('otherEtherVeil'),
        metadata: Sunna.conditionals.otherEtherVeil,
        fields: [agentField(buff.m2_atk_)],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('afterUltimate', { duration: dm.m4.duration }),
        metadata: Sunna.conditionals.afterUltimate,
        fields: [agentField(buff.m4_common_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('focusedCreation', { duration: dm.m6.duration }),
        metadata: Sunna.conditionals.focusedCreation,
        fields: [
          agentField(buff.m6_crit_dmg_),
          agentField(buff.m6_catsGazeDmg_),
        ],
      },
    },
  ],
})

export default sheet

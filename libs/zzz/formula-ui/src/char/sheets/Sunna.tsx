import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sunna } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sunna'
const [, ch] = trans('char', key)
const buffField = buffFieldFor(key, Sunna.buffs)
const dm = mappedStats.char[key]

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    special: {
      EXSpecialAttackSpecialPhotographyTechnique: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeil', dm.etherVeil),
            metadata: Sunna.conditionals.etherVeil,
            fields: [buffField('etherVeil_atk')],
          },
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
        fields: [buffField('core_atk')],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('daydreamersCounterpoint', { duration: dm.ability.duration }),
        metadata: Sunna.conditionals.daydreamersCounterpoint,
        fields: [buffField('ability_stun_')],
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
        fields: [buffField('m1_defRed_')],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('otherEtherVeil'),
        metadata: Sunna.conditionals.otherEtherVeil,
        fields: [buffField('m2_atk_')],
      },
    },
  ],
  m4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('afterUltimate', { duration: dm.m4.duration }),
        metadata: Sunna.conditionals.afterUltimate,
        fields: [buffField('m4_common_dmg_')],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('focusedCreation', { duration: dm.m6.duration }),
        metadata: Sunna.conditionals.focusedCreation,
        fields: [buffField('m6_crit_dmg_'), buffField('m6_catsGazeDmg_')],
      },
    },
  ],
})

export default sheet

import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sigrid } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sigrid'
const [, ch] = trans('char', key)
const cond = Sigrid.conditionals
const buff = Sigrid.buffs

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag }
}

const sheet = createBaseSheet(key, {
  ability: [
    {
      type: 'fields',
      fields: [buffField('ability_atk')],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('contamination'),
        metadata: cond.contamination,
        fields: [buffField('ability_contamination_common_dmg_')],
      },
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [buffField('m1_atk_')],
    },
  ],
  perSkillAbility: {
    basic: {
      BasicAttackConvergingSpear: [
        {
          type: 'conditional',
          conditional: {
            label: ch('successfulBlock'),
            metadata: cond.successfulBlock,
            fields: [buffField('successfulBlock_dazeInc_')],
          },
        },
      ],
    },
    chain: {
      ChainAttackEncroachingIce: [
        {
          type: 'conditional',
          conditional: {
            label: ch('tempered'),
            metadata: cond.tempered,
            fields: [buffField('tempered_dmg_')],
          },
        },
      ],
    },
  },
})

export default sheet

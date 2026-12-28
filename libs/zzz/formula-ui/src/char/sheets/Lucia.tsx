import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Lucia from '@genshin-optimizer/zzz/formula/meta/char/Lucia'
import dm from '@genshin-optimizer/zzz/stats/char/Lucia'
import { fieldForBuff, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Lucia'
const [, ch] = trans('char', key)
const cond = Lucia.conditionals
const buff = Lucia.buffs
const formula = Lucia.formulas

const sheet = createBaseSheet(key, dm, {
  perSkillAbility: {
    special: {
      EXSpecialAttackSymphonyOfTheReaperDaybreak: [
        {
          type: 'conditional',
          conditional: {
            label: ch('exSpecialCond'),
            metadata: cond.darkbreaker,
            // The Sheer Force that Darkbreaker gives the squad:
            // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L860
            fields: [agentField(buff.exSpecial_sheerForce)],
          },
        },
        {
          type: 'fields',
          fields: [agentField(buff.exSpecial_harmony_dmg_, 'harmony.flat_dmg')],
        },
      ],
    },
    chain: {
      UltimateChargeGreatArmor: [
        {
          type: 'fields',
          fields: [agentField(formula.ult_heal)],
        },
      ],
    },
  },
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.etherVeil'),
        metadata: cond.etherVeil,
        fields: [fieldForBuff(buff.core_hp_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.dreamersNurseryRhyme'),
        metadata: cond.dreamersNurseryRhyme,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialCond'),
        metadata: cond.darkbreaker,
        fields: [fieldForBuff(buff.ability_crit_dmg_)],
      },
    },
  ],
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.dreamersNurseryRhyme'),
        metadata: cond.dreamersNurseryRhyme,
        fields: [fieldForBuff(buff.m1_resIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('coreCond.etherVeil'),
        metadata: cond.etherVeil,
        fields: [agentField(buff.m2_harmony_dmg_, 'harmony.dmg_')],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialCond'),
        metadata: cond.darkbreaker,
        fields: [fieldForBuff(buff.m2_sheer_dmg_)],
      },
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        // Wellspring and squad members' Ether Veils also turn these buffs on
        label: ch('otherEtherVeil'),
        metadata: cond.otherEtherVeil,
        fields: [
          agentField(buff.m6_atk_),
          agentField(buff.m6_harmony_crit_, 'harmony.crit_'),
          agentField(buff.m6_harmony_crit_dmg_, 'harmony.crit_dmg_'),
        ],
      },
    },
  ],
})

export default sheet

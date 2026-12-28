import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Robin from '@genshin-optimizer/zzz/formula/meta/char/Robin'
import dm from '@genshin-optimizer/zzz/stats/char/Robin'
import { fieldForBuff, trans } from '../../util'
import { type AgentFormula, agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
const cond = Robin.conditionals
const buff = Robin.buffs
const formula = Robin.formulas

function shieldField(
  shield: AgentFormula & { tag: { q: 'shield' } }
): Document {
  return { type: 'fields', fields: [agentField(shield)] }
}

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('rousingAria'),
        metadata: cond.rousingAria,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
    shieldField(formula.core_maxShield),
  ],
  ability: [
    {
      type: 'fields',
      fields: [agentField(buff.ability_atk)],
    },
  ],
  perSkillAbility: {
    special: {
      SpecialAttackAllVoicesSingWithMe: [
        {
          type: 'conditional',
          conditional: {
            label: ch('guardianAria'),
            metadata: cond.guardianAria,
            fields: [fieldForBuff(buff.guardianAria_def)],
          },
        },
        {
          type: 'conditional',
          conditional: {
            label: ch('accentBeat'),
            metadata: cond.accentBeat,
          },
        },
        shieldField(formula.allVoices_shield),
      ],
      SpecialAttackSongsInHarmony: [shieldField(formula.songsInHarmony_shield)],
      EXSpecialAttackSeismicChorus: [
        shieldField(formula.seismicChorus_shield),
        {
          type: 'fields',
          fields: [agentField(buff.exSpecial_flat_dmg)],
        },
      ],
    },
    assist: {
      EntrySkillMomentOfStarglow: [shieldField(formula.starglow_shield)],
    },
  },
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('accentBeat'),
        metadata: cond.accentBeat,
        fields: [fieldForBuff(buff.m1_defIgn_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('aftershock'),
        metadata: cond.aftershock,
        fields: [fieldForBuff(buff.m2_resIgn_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m4_common_dmg_)],
    },
  ],
  m6: [
    {
      type: 'conditional',
      conditional: {
        label: ch('guardianAria'),
        metadata: cond.guardianAria,
        fields: [fieldForBuff(buff.m6_sharp_dmg_)],
      },
    },
    {
      type: 'fields',
      fields: [agentField(buff.m6_exSpecial_crit_)],
    },
  ],
})

export default sheet

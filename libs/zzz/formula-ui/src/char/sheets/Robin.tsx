import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Robin from '@genshin-optimizer/zzz/formula/meta/char/Robin'
import dm from '@genshin-optimizer/zzz/stats/char/Robin'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
const cond = Robin.conditionals
const buff = Robin.buffs
const formula = Robin.formulas

/** Names of the formulas that are a shield */
type ShieldFormula = {
  [Name in keyof typeof formula]: (typeof formula)[Name]['tag'] extends {
    q: 'shield'
  }
    ? Name
    : never
}[keyof typeof formula]

/** Harmonic Shield field, titled by its label in char_Robin */
function shieldField(name: ShieldFormula) {
  return {
    type: 'fields',
    fields: [{ title: ch(name), fieldRef: formula[name].tag }],
  } satisfies Document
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
    shieldField('core_maxShield'),
  ],
  ability: [
    {
      type: 'fields',
      fields: [{ title: ch('ability_atk'), fieldRef: buff.ability_atk.tag }],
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
        shieldField('allVoices_shield'),
      ],
      SpecialAttackSongsInHarmony: [shieldField('songsInHarmony_shield')],
      EXSpecialAttackSeismicChorus: [
        shieldField('seismicChorus_shield'),
        {
          type: 'fields',
          fields: [
            {
              title: ch('exSpecial_flat_dmg'),
              fieldRef: buff.exSpecial_flat_dmg.tag,
            },
          ],
        },
      ],
    },
    assist: {
      EntrySkillMomentOfStarglow: [shieldField('starglow_shield')],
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
      fields: [
        {
          title: ch('m6_exSpecial_crit_'),
          fieldRef: buff.m6_exSpecial_crit_.tag,
        },
      ],
    },
  ],
})

export default sheet

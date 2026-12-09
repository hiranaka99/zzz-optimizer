import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Robin } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
const cond = Robin.conditionals
const buff = Robin.buffs
const formula = Robin.formulas

/** Harmonic Shield field, titled by its label in char_Robin */
function shieldField(name: keyof typeof formula) {
  return {
    type: 'fields',
    fields: [{ title: ch(name), fieldRef: formula[name].tag }],
  } satisfies Document
}

const sheet = createBaseSheet(key, {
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
})

export default sheet

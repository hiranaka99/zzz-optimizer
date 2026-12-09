import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Robin } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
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
  perSkillAbility: {
    special: {
      SpecialAttackAllVoicesSingWithMe: [shieldField('allVoices_shield')],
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
  core: [shieldField('core_maxShield')],
})

export default sheet

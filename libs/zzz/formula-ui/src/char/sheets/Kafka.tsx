import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Kafka } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Kafka'
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const cond = Kafka.conditionals
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const buff = Kafka.buffs
const formula = Kafka.formulas

/** A field for one of her Lightning Surge / Polarity Disorder formulas, titled from char_Kafka */
function disorderHitField(name: keyof typeof formula) {
  return {
    type: 'fields' as const,
    fields: [{ title: ch(name), fieldRef: formula[name].tag }],
  }
}

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    basic: {
      BasicAttackTorture: [disorderHitField('basic_lightningSurge_dmg')],
      BasicAttackDiscordantEcho: [
        disorderHitField('basic_polarityDisorder_dmg'),
      ],
    },
    special: {
      EXSpecialAttackNocturneHuntRecitative: [
        disorderHitField('exSpecial_lightningSurge_dmg'),
      ],
    },
    chain: {
      UltimateRequiemForYesterday: [
        disorderHitField('ult_polarityDisorder_dmg'),
      ],
    },
  },
  core: [disorderHitField('core_lightningSurge_dmg')],
  m4: [disorderHitField('m4_lightningSurge_dmg')],
})

export default sheet

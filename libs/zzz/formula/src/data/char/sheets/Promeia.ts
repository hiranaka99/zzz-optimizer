import { cmpGE, type NumNode, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Promeia'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Promeia'

const { char } = own

// TODO: Add conditionals
const { boolConditional } = allBoolConditionals(key)
const { listConditional } = allListConditionals(key, ['val1', 'val2'])
const { numConditional } = allNumConditionals(key, true, 0, 2)

const { exSpecialUsed, presumptionOfGuilt } = allBoolConditionals(key)

/** `node` if the squad has another Anomaly or Support Agent, else 0 */
const abilityCheck = (node: NumNode) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('anomaly'),
      team.common.count.withSpecialty('support')
    ),
    2,
    node
  )

// Presumption of Guilt sits on the enemy. Its `OnBuffDamageBeingHit` ignores DEF
// for any hit tagged Abloom, whoever deals it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_MathSkill.json#L152-L190
// So it's an enemy debuff, which adds to `defIgn_` in the DEF Multiplier. A
// squad `defIgn_` would miss Aria's Abloom: that hit skips Abloom-only DEF
// ignores, since Phoenix's M6 covers only Phoenix's own.
// The same file has a DEF ignore tied to M2 (#L62-L98). Its value is 0 and the
// kit text doesn't mention it, so it's left out.
const guiltDefIgn = (name: string, value: NumNode) =>
  registerBuff(
    name,
    enemyDebuff.common.defRed_.addWithDmgType(
      'abloom',
      abilityCheck(presumptionOfGuilt.ifOn(value))
    )
  )

const m6_resIgn_ = cmpGE(char.mindscape, 6, percent(dm.m6.resIgn_))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Buffs
  registerBuff(
    'm6_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, boolConditional.ifOn(1))
    )
  ),
  registerBuff(
    'team_dmg_',
    teamBuff.combat.common_dmg_.add(listConditional.map({ val1: 1, val2: 2 }))
  ),
  registerBuff('enemy_defRed_', enemyDebuff.common.defRed_.add(numConditional)),

  // Additional Ability
  registerBuff(
    'ability_ice_anomBuildup_',
    ownBuff.combat.anomBuildup_.ice.add(
      abilityCheck(exSpecialUsed.ifOn(percent(dm.ability.ice_anomBuildup_)))
    )
  ),
  ...guiltDefIgn('ability_abloom_defIgn_', percent(dm.ability.abloom_defIgn_)),

  // Mindscapes
  ...guiltDefIgn(
    'm1_abloom_defIgn_',
    cmpGE(char.mindscape, 1, percent(dm.m1.abloom_defIgn_))
  ),
  // M6's hook covers all Anomaly damage Promeia deals, and only that:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_Talent_04.json#L150-L165
  // Unconfirmed: whether it also covers an Abloom that Promeia triggers from a
  // teammate's Anomaly. It's left out there, so that Abloom may be too low.
  // List the buff once with no damage type, so the sheet shows its value.
  registerBuff(
    'm6_resIgn_',
    ownBuff.combat.resIgn_.add(m6_resIgn_),
    undefined,
    undefined,
    false
  ),
  ...(['anomaly', 'disorder'] as const).flatMap((type) =>
    ownBuff.combat.resIgn_.addWithDmgType(type, m6_resIgn_)
  )
)
export default sheet

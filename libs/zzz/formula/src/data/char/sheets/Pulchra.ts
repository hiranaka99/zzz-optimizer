import { cmpGE, cmpLT, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Pulchra'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Pulchra'

const { char } = own

const { hunters_gait, binding_trap } = allBoolConditionals(key)

// Only the Additional Ability applies Binding Trap, so M1 and M6 need its squad
// too. Pulchra counts once herself, as a Sons of Calydon member.
// HakushinData c89ce79, character/1351.json:11,1392,1411,1441, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/PulchraAbility/Pulchra_MathSkill.json#L15-L216
const ifBindingTrap = (value: number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('attack'),
      team.common.count.withSpecialty('rupture'),
      team.common.count.withFaction('SonsOfCalydon')
    ),
    2,
    binding_trap.ifOn(percent(value))
  )

const m6_special_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'special',
  cmpGE(char.mindscape, 6, percent(dm.m6.dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Special Rending Claw - Nightmare Shadow is aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackRendingClawNightmareShadow',
      0,
      { damageType1: 'special', damageType2: 'aftershock' },
      'atk',
      undefined,
      ...m6_special_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackRendingClawNightmareShadow',
      1,
      { damageType1: 'special', damageType2: 'aftershock' },
      'atk',
      undefined,
      ...m6_special_dmg_
    )
  ),

  // Buffs
  registerBuff(
    'core_dazeInc_',
    ownBuff.combat.dazeInc_.add(
      hunters_gait.ifOn(percent(subscript(char.core, dm.core.dazeInc_)))
    )
  ),
  registerBuff(
    'ability_aftershock_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'aftershock',
      cmpLT(char.mindscape, 6, ifBindingTrap(dm.ability.aftershock_dmg_))
    )
  ),
  registerBuff(
    'm1_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(char.mindscape, 1, ifBindingTrap(dm.m1.crit_))
    )
  ),
  registerBuff(
    'm2_atk_',
    ownBuff.combat.atk_.add(
      cmpGE(char.mindscape, 2, hunters_gait.ifOn(percent(dm.m2.atk_)))
    )
  ),
  registerBuff('m6_special_dmg_', m6_special_dmg_, undefined, undefined, false),
  registerBuff(
    'm6_common_dmg_',
    // Part of the Binding Trap debuff, which "now also applies to all damage
    // types". Unresolved (#466): the game data only adds it to direct hits, with
    // OnBeingHit, so whether it applies to Anomaly and Disorder DMG is unknown.
    // HakushinData c89ce79, character/1351.json:1441, and:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/PulchraAbility/Pulchra_MathSkill.json#L171-L191
    teamBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, ifBindingTrap(dm.ability.aftershock_dmg_))
    )
  )
)
export default sheet

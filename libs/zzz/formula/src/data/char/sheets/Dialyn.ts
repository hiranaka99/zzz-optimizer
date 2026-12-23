import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Dialyn'
import {
  allBoolConditionals,
  customDmg,
  enemyDebuff,
  noHit,
  own,
  ownBuff,
  percent,
  prevMember,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Dialyn'

const { char } = own

const { malicious_complaint, overwhelmingly_positive } =
  allBoolConditionals(key)

const ability_check = (a: NumNode | number, b?: NumNode | number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('attack'),
      team.common.count.withSpecialty('rupture')
    ),
    1,
    a,
    b
  )

// The game picks the previous member in squad order, wrapping around, and reads
// their in-combat stat (`Atk_Battle`, or `SkipDefAttack_Battle` for Sheer Force):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Azural_MathSkill.json#L98-L401
// It is a stat of theirs, so buffs limited to the type of Dialyn's hit don't count
const prevStatTag = { dst: key, ...noHit } as const
const prevSpecialty = prevMember.char.specialty.withTag(prevStatTag)
const ability_prevMember_dmg = ownBuff.combat.flat_dmg.addWithDmgType(
  'exSpecial',
  ability_check(
    cmpEq(
      prevSpecialty,
      'attack',
      prod(
        prevMember.final.atk.withTag(prevStatTag),
        percent(dm.ability.attack_dmg)
      ),
      cmpEq(
        prevSpecialty,
        'rupture',
        prod(
          prevMember.final.sheerForce.withTag(prevStatTag),
          percent(dm.ability.rupture_dmg)
        )
      )
    )
  )
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackRock',
      0,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      ...ability_prevMember_dmg
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackScissors',
      0,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      ...ability_prevMember_dmg
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackPaper',
      0,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      ...ability_prevMember_dmg
    )
  ),

  ...customDmg(
    'm6_dmg',
    { attribute: 'physical', damageType1: 'exSpecial' },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  // Reads initial CRIT Rate (`property(Crit)`, not `Crit_Battle`), unrounded:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Azural_UniqueSkill.json#L247
  registerBuff(
    'core_impact',
    ownBuff.combat.impact.add(
      min(
        dm.core.max_impact,
        prod(
          max(
            0,
            sum(own.initial.crit_, prod(-1, percent(dm.core.crit_threshold)))
          ),
          subscript(char.core, dm.core.impact),
          constant(100)
        )
      )
    )
  ),
  registerBuff(
    'core_stun_',
    enemyDebuff.common.stun_.add(
      malicious_complaint.ifOn(percent(subscript(char.core, dm.core.stun_)))
    )
  ),
  registerBuff(
    'ability_exSpecial_crit_dmg_',
    ownBuff.combat.crit_dmg_.addWithDmgType(
      'exSpecial',
      ability_check(percent(dm.ability.exSpecial_crit_dmg_))
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      ability_check(
        overwhelmingly_positive.ifOn(percent(dm.ability.common_dmg_))
      )
    )
  ),
  registerBuff(
    'ability_prevMember_dmg',
    ability_prevMember_dmg,
    undefined,
    undefined,
    false
  ),
  // `BuffModifier_Azural_UniqueSkill` ignores All-Attribute RES in `OnHitOther`,
  // which only covers direct hits (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Azural_UniqueSkill.json#L735-L755
  registerBuff(
    'm1_resIgn_',
    teamBuff.combat.direct_resIgn_.add(
      cmpGE(
        char.mindscape,
        1,
        ability_check(overwhelmingly_positive.ifOn(percent(dm.m1.resIgn_)))
      )
    )
  ),
  registerBuff(
    'm2_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(char.mindscape, 2, malicious_complaint.ifOn(percent(dm.m2.stun_)))
    )
  ),
  registerBuff(
    'm2_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(
        char.mindscape,
        2,
        malicious_complaint.ifOn(percent(dm.m2.common_dmg_))
      )
    )
  ),
  registerBuff(
    'm4_atk',
    ownBuff.combat.atk.add(
      cmpGE(
        char.mindscape,
        4,
        ability_check(overwhelmingly_positive.ifOn(percent(dm.m4.atk)))
      )
    )
  )
)
export default sheet

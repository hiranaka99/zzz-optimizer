import {
  cmpGE,
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Lucia'
import {
  allBoolConditionals,
  customHeal,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  registerBuffFormula,
  team,
  teamBuff,
} from '../../util'
import { delusionRepriseOn } from '../delusionReprise'
import { anyEtherVeilOn } from '../etherVeil'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'
import { wellspringHp_, wellspringOn } from '../wellspring'

const key = 'Lucia' satisfies CharacterKey
const baseTag = getBaseTag(data_gen)

const { char } = own

const { darkbreaker, etherVeil, dreamersNurseryRhyme, otherEtherVeil } =
  allBoolConditionals(key)

// Mindscape 2 needs the zone tag `ThemeSpace_Type_01`, which every Agent's
// Wellspring has. Lucia doesn't have to be the one who activated it:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1851
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_Talent_02.json#L43-L69
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_ExSummon_Buff.json#L247-L271
const inWellspring = wellspringOn(key)

// Mindscape 6 needs the generic zone tag `ThemeSpace`. Wellspring, Delusion
// Reprise and Cissia's Cold-Blooded all have it, and cover the whole squad.
// `otherEtherVeil` stands for any Ether Veil without a toggle of its own.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1875
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_Talent_04.json#L2-L90
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_01.json#L487-L492
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_02.json#L348-L353
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_04.json#L213-L218
const inEtherVeil = max(
  inWellspring,
  delusionRepriseOn(key),
  anyEtherVeilOn(key, [['Cissia', 'etherVeil']]),
  otherEtherVeil.ifOn(1)
)

const exSpecial_harmony_dmg_ = ownBuff.combat.flat_dmg.add(
  prod(own.final.hp, sum(percent(0.34), prod(char.special, percent(0.03))))
)
const m2_harmony_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 2, cmpGE(inWellspring, 1, percent(dm.m2.harmony_dmg_)))
)
const harmony_crit_ = ownBuff.combat.crit_.add(
  cmpGE(char.mindscape, 6, cmpGE(inEtherVeil, 1, percent(1)))
)
const harmony_crit_dmg_ = ownBuff.combat.crit_dmg_.add(
  cmpGE(
    char.mindscape,
    6,
    cmpGE(inEtherVeil, 1, percent(dm.m6.harmony_crit_dmg_))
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
      'basic',
      'BasicAttackOrbitalCombo',
      5,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackOrbitalCombo',
      6,
      { ...baseTag, damageType1: 'basic', damageType2: 'aftershock' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DodgeCounterStardustEcho',
      1,
      { ...baseTag, damageType1: 'dodgeCounter' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackSymphonyOfTheReaperStorm',
      1,
      { ...baseTag, damageType1: 'special' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackSymphonyOfTheReaperStorm',
      2,
      { ...baseTag, damageType1: 'special', damageType2: 'aftershock' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSymphonyOfTheReaperDaybreak',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'QuickAssistCrushingMist',
      1,
      { ...baseTag, damageType1: 'quickAssist' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'QuickAssistCrushingMist',
      2,
      { ...baseTag, damageType1: 'quickAssist', damageType2: 'aftershock' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpHarmonyOfPaintedDreams',
      0,
      { ...baseTag, damageType1: 'assistFollowUp' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackStageOfBrilliance',
      0,
      { ...baseTag, damageType1: 'chain' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    // The text calls the whole Ultimate a Harmony, whose "final attack" gains the
    // flat DMG from Max HP. The game data gives that to `ExSummonLastHit` hits and
    // Mindscapes 2 and 6 to `ExSummonHit` hits, but not which hits have those tags.
    // That the main strike is the last hit, and the charge a Harmony hit, is
    // inferred from the text (#466):
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1119
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_ExSummon_Buff.json#L112-L155
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_Talent_02.json#L43-L69
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_Talent_04.json#L39-L90
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateChargeGreatArmor',
      0,
      { ...baseTag, damageType1: 'ult' },
      'atk',
      undefined,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateChargeGreatArmor',
      1,
      { ...baseTag, damageType1: 'ult' },
      'atk',
      undefined,
      exSpecial_harmony_dmg_,
      m2_harmony_dmg_,
      harmony_crit_,
      harmony_crit_dmg_
    )
  ),

  ...customHeal(
    'ult_heal',
    prod(own.final.hp, sum(percent(0.01), prod(char.chain, percent(0.0005))))
  ),

  // Buffs
  registerBuffFormula(
    'exSpecial_sheerForce',
    teamBuff.combat.sheerForce.add(
      darkbreaker.ifOn(
        min(
          sum(constant(612), prod(char.special, constant(24))),
          sum(
            constant(12),
            prod(
              own.initial.hp,
              constant(0.005),
              sum(constant(5), prod(char.special, constant(0.2)))
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'exSpecial_harmony_dmg_',
    exSpecial_harmony_dmg_,
    undefined,
    false,
    false
  ),
  registerBuff(
    'core_hp_',
    teamBuff.combat.hp_.add(wellspringHp_(key, etherVeil, dm.core.hp_))
  ),
  registerBuff(
    'core_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      dreamersNurseryRhyme.ifOn(
        percent(subscript(char.core, dm.core.common_dmg_))
      )
    )
  ),
  registerBuff(
    'ability_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('rupture'),
          team.common.count.withSpecialty('stun')
        ),
        1,
        darkbreaker.ifOn(percent(dm.ability.crit_dmg_))
      )
    )
  ),
  // `Lucia_BuffInThemeSpaceTalent01Buff02_Modifier` ignores All-Attribute RES in
  // `OnHitOther`, which only covers direct hits (#378):
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Lucia_UniqueSkill.json#L681-L692
  registerBuff(
    'm1_resIgn_',
    teamBuff.combat.direct_resIgn_.add(
      cmpGE(
        char.mindscape,
        1,
        dreamersNurseryRhyme.ifOn(percent(dm.m1.resIgn_))
      )
    )
  ),
  registerBuff('m2_harmony_dmg_', m2_harmony_dmg_, undefined, false, false),
  registerBuff(
    'm2_sheer_dmg_',
    teamBuff.combat.sheer_dmg_.add(
      cmpGE(
        char.mindscape,
        2,
        darkbreaker.ifOn(cmpGE(inWellspring, 1, percent(dm.m2.sheer_dmg_)))
      )
    )
  ),
  registerBuff(
    'm6_atk_',
    ownBuff.combat.atk.add(
      cmpGE(
        char.mindscape,
        6,
        cmpGE(inEtherVeil, 1, prod(own.initial.hp, percent(dm.m6.atk_)))
      )
    )
  ),
  registerBuff('m6_harmony_crit_', harmony_crit_, undefined, false, false),
  registerBuff(
    'm6_harmony_crit_dmg_',
    harmony_crit_dmg_,
    undefined,
    false,
    false
  )
)
export default sheet

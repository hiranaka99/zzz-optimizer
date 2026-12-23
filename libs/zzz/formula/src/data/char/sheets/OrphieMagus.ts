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
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/OrphieMagus'
import {
  allBoolConditionals,
  customDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'OrphieMagus'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { zeroedIn, ultUsed } = allBoolConditionals(key)

const m1_fire_resIgn_ = ownBuff.combat.resIgn_.fire.add(
  cmpGE(char.mindscape, 1, percent(dm.m1.fire_resIgn_))
)
const m4_common_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(char.mindscape, 4, percent(dm.m4.dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // The 1st Basic hit is physical and has no Anomaly Buildup. The 2nd has some,
    // and her weapon's glow effect starts during it, so it has no override and
    // deals Fire DMG. This is inferred: the skill text only says the combo deals
    // both, and no source tags the element of each hit.
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1301.json#L284
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1301.json#L310
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Brujas_NormalAttack_Effect.json#L6-L107
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureFlamethrower',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    // Basic hit 6 is aftershock
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureFlamethrower',
      5,
      { ...baseTag, damageType1: 'basic', damageType2: 'aftershock' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackRushCommand',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // SpecialAttackCorrosiveFlash is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackCorrosiveFlash',
      0,
      { ...baseTag, damageType1: 'special', damageType2: 'aftershock' },
      'atk',
      undefined,
      m1_fire_resIgn_
    ),
    // EXSpecialAttackWatchYourStep is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackWatchYourStep',
      0,
      {
        ...baseTag,
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
      },
      'atk'
    ),
    // EXSpecialAttackCrimsonVortex is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackCrimsonVortex',
      0,
      {
        ...baseTag,
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
      },
      'atk',
      undefined,
      m1_fire_resIgn_
    ),
    // EXSpecialAttackHeatCharge is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackHeatCharge',
      0,
      {
        ...baseTag,
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
      },
      'atk',
      undefined,
      m1_fire_resIgn_,
      m4_common_dmg_
    ),
    // EXSpecialAttackFieryEruption is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackFieryEruption',
      0,
      {
        ...baseTag,
        damageType1: 'exSpecial',
        damageType2: 'aftershock',
      },
      'atk',
      undefined,
      m1_fire_resIgn_
    ),
    // ChainAttackOverheatedBarrel is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackOverheatedBarrel',
      0,
      {
        ...baseTag,
        damageType1: 'chain',
        damageType2: 'aftershock',
      },
      'atk'
    ),
    // Both hits of UltimateDanceWithFire are aftershocks and get M4's bonus.
    // The second is the same laser, firing for longer.
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1301.json#L1155
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1301.json#L1759
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1301.json#L1797
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Brujas_Talent_03.json#L57-L70
    ...[0, 1].map((hitNumber) =>
      dmgDazeAndAnomOverride(
        dm,
        'chain',
        'UltimateDanceWithFire',
        hitNumber,
        {
          ...baseTag,
          damageType1: 'ult',
          damageType2: 'aftershock',
        },
        'atk',
        undefined,
        m4_common_dmg_
      )
    )
  ),

  ...customDmg(
    'm6_dmg',
    {
      ...baseTag,
      damageType1: 'exSpecial',
      damageType2: 'aftershock',
    },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(percent(subscript(char.core, dm.core.crit_)))
  ),
  registerBuff(
    'core_aftershock_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'aftershock',
      percent(subscript(char.core, dm.core.aftershock_dmg_))
    )
  ),
  registerBuff(
    'core_atk',
    teamBuff.combat.atk.add(
      zeroedIn.ifOn(
        min(
          subscript(char.core, dm.core.max_atk),
          sum(
            subscript(char.core, dm.core.atk),
            prod(
              max(sum(own.initial.enerRegen, -dm.core.enerRegen_threshold), 0),
              constant(10),
              dm.core.add_atk
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_aftershock_defIgn_',
    teamBuff.combat.defIgn_.addWithDmgType(
      'aftershock',
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('support')
        ),
        1,
        zeroedIn.ifOn(percent(dm.ability.aftershock_defIgn_))
      )
    )
  ),
  registerBuff('m1_fire_resIgn_', m1_fire_resIgn_, undefined, undefined, false),
  registerBuff(
    'm1_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 1, zeroedIn.ifOn(percent(dm.m1.dmg_)))
    )
  ),
  registerBuff(
    'm2_atk_',
    ownBuff.combat.atk_.add(
      cmpGE(char.mindscape, 2, ultUsed.ifOn(percent(dm.m2.atk_)))
    )
  ),
  registerBuff('m4_common_dmg_', m4_common_dmg_, undefined, undefined, false)
)
export default sheet

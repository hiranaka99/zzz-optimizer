import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Rina'
import {
  allBoolConditionals,
  notOwnBuff,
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
  enhancedAttackGate,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Rina'

const { char } = own

const {
  minions_onField,
  shocked_enemy,
  within_10m,
  active_char,
  exSpecial_chain_ult_hit,
} = allBoolConditionals(key)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic whack the dimwit hits 1-2 are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWhackTheDimwit',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWhackTheDimwit',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    // Spotless cycles one stage per trigger (ZenlessData e3945772,
    // Rina_Upgrade_01.json:834–961). At six Fright stacks Midnight replaces
    // that stage (3.4 HakushinData c89ce79, character/1211.json:270–278).
    // ZZZ Analytics logs A–C in hiranaka99/zzz-optimizer#78: 1211023–24
    // are Physical, 1211025 is Electric. Companion 1211026 deals no damage.
    ...dm.basic.BasicAttackMorningCleanup.map((_, stage) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackMorningCleanup',
        stage,
        {
          attribute: stage < 2 ? 'physical' : 'electric',
          damageType1: 'basic',
        },
        'atk',
        ...enhancedAttackGate()
      )
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackMidnightCleanup',
      0,
      { attribute: 'electric', damageType1: 'basic' },
      'atk',
      ...enhancedAttackGate()
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackSuddenSurprise',
      0,
      { damageType1: 'dash' },
      'atk'
    )
  ),

  // Buffs
  registerBuff(
    'core_pen_',
    notOwnBuff.final.pen_.add(
      minions_onField.ifOn(
        min(
          prod(
            cmpGE(
              char.mindscape,
              1,
              within_10m.ifOn(percent(dm.m1.core_buff_), percent(1)),
              percent(1)
            ),
            percent(dm.core.max_pen_)
          ),
          prod(
            cmpGE(
              char.mindscape,
              1,
              within_10m.ifOn(percent(dm.m1.core_buff_), percent(1)),
              percent(1)
            ),
            sum(
              prod(own.final.pen_, percent(dm.core.pen_scaling)),
              percent(subscript(char.core, dm.core.pen_))
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_electric_dmg_',
    teamBuff.combat.dmg_.electric.add(
      cmpGE(
        sum(
          team.common.count.electric,
          team.common.count.withFaction('VictoriaHousekeepingCo')
        ),
        3,
        shocked_enemy.ifOn(percent(dm.ability.electric_dmg_))
      )
    )
  ),
  // Potential Awakening: Perfect Service, 0 below Potential Lv. 2:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1211.json#L1667-L1712
  // Her own PEN Ratio is always raised:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Rina_Upgrade_02.json#L123-L149
  registerBuff(
    'potential_pen_',
    ownBuff.combat.pen_.add(
      percent(subscript(char.potential, dm.potential.pen_))
    )
  ),
  // The conversion reads her in-combat PEN Ratio (`PenRatio_Battle`) without
  // rounding it down:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/RinaAbility/Rina_UniqueSkill.json#L100-L115
  // Unlike the PEN Ratio of the Core Passive, which the game removes from Rina
  // again, it covers the whole squad with her:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/RinaAbility/Rina_UniqueSkill.json#L178-L225
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/RinaAbility/Rina_UniqueSkill.json#L503-L510
  ...(['atk', 'def'] as const).flatMap((stat) =>
    registerBuff(
      `potential_${stat}`,
      teamBuff.combat[stat].add(
        minions_onField.ifOn(
          min(
            subscript(char.potential, dm.potential[`max_${stat}`]),
            prod(
              max(0, own.final.pen_),
              // The step is the same at every level with Perfect Service
              1 / dm.potential.penStep[2],
              subscript(char.potential, dm.potential[stat])
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'm2_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 2, active_char.ifOn(percent(dm.m2.common_dmg_)))
    )
  ),
  registerBuff(
    'm4_enerRegen',
    ownBuff.combat.enerRegen.add(
      cmpGE(char.mindscape, 4, minions_onField.ifOn(percent(dm.m4.enerRegen)))
    )
  ),
  registerBuff(
    'm6_electric_dmg_',
    teamBuff.combat.dmg_.electric.add(
      cmpGE(
        char.mindscape,
        6,
        exSpecial_chain_ult_hit.ifOn(percent(dm.m6.electric_dmg_))
      )
    )
  )
)
export default sheet

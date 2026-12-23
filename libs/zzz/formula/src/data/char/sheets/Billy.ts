import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Billy'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Billy'

const { char } = own

const { crouchingShot } = allBoolConditionals(key)
const { ult_dmg_stacks } = allNumConditionals(key, true, 0, dm.ability.stacks)
// Four equal steps of 8% within 20, 15, 10 and 5 of the enemy, so the value is
// the number of steps.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BillyAbility/Billy_Talent_03.json#L9-L96
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L3444-L3445
// Up to 32%:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1562
// The distances are in meters, as for Starlight Engine Replica, which needs
// "at least 6 meters" and has `Distance` 6:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/13108.json#L98
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/WeaponAbility/Weapon_Ability_13108.json#L19-L24
// This was once `distance`, a CRIT Rate from 0 to 32. Don't reuse that name:
// saved teams can still hold it.
const m4Steps = ['within20', 'within15', 'within10', 'within5']
const { m4_proximity } = allListConditionals(key, m4Steps)
const { m6_stacks } = allNumConditionals(key, true, 0, dm.m6.stacks)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Buffs
  // A plain DMG Bonus on Billy, from entering Crouching Shot (`Start`) and from
  // each Rolling Shot (`Start_02_*`). Walking, running, standing by, being hit,
  // switching out and dying remove it. No attack does, so it also covers attacks
  // launched out of Crouching Shot.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BillyAbility/Billy_UniqueSkill.json#L4-L304
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BillyAbility/Billy_UniqueSkill.json#L454-L456
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1524
  // `Start_02_*` are the Rolling Shots: M2 makes them Invulnerable.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/BillyAbility/Billy_Talent_02.json#L4-L54
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1081.json#L1550
  registerBuff(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      crouchingShot.ifOn(percent(subscript(char.core, dm.core.common_dmg_)))
    )
  ),
  registerBuff(
    'ability_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      cmpGE(
        sum(
          team.common.count.physical,
          team.common.count.withFaction('CunningHares')
        ),
        3,
        prod(ult_dmg_stacks, percent(dm.ability.ult_dmg_))
      )
    )
  ),
  registerBuff(
    'm2_dodgeCounter_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'dodgeCounter',
      cmpGE(char.mindscape, 2, percent(dm.m2.dodgeCounter_dmg_))
    )
  ),
  registerBuff(
    'm4_exSpecial_crit_',
    ownBuff.combat.crit_.addWithDmgType(
      'exSpecial',
      cmpGE(
        char.mindscape,
        4,
        prod(
          m4_proximity.value,
          percent(dm.m4.exSpecial_crit_ / m4Steps.length)
        )
      )
    )
  ),
  registerBuff(
    'm6_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 6, prod(m6_stacks, percent(dm.m6.dmg_)))
    )
  )
)
export default sheet

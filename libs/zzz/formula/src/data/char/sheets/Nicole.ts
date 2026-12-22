import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Nicole'
import {
  allBoolConditionals,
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
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Nicole'

const { char } = own

const { bulletsOrFieldHit } = allBoolConditionals(key)
const { fieldHitsEnemy } = allNumConditionals(key, true, 0, dm.m6.stacks)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic is physical
    ...(['BasicAttackCunningCombo', 'BasicAttackDoAsIPlease'] as const).flatMap(
      (ability) =>
        [0, 1, 2].map((hit) =>
          dmgDazeAndAnomOverride(
            dm,
            'basic',
            ability,
            hit,
            { damageType1: 'basic' },
            'atk'
          )
        )
    ),
    // Dash Attack Jack In The Box is physical
    ...[0, 1].map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'dodge',
        'DashAttackJackInTheBox',
        hit,
        { damageType1: 'dash' },
        'atk'
      )
    )
  ),

  // Buffs
  registerBuff(
    'core_defRed_',
    enemyDebuff.common.defRed_.add(
      bulletsOrFieldHit.ifOn(subscript(char.core, dm.core.def_red_))
    )
  ),
  // All units deal 25% more Ether DMG to the debuffed enemy: HakushinData
  // c89ce79, character/1031.json:2217. The game adds it to the DMG Bonus only
  // when the damage element is Ether. That Ether Anomalies count is inferred
  // from this check, as the modifier doesn't name them:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/NostradamusAbility/Nostradamus_UniqueSkill.json#L133-L151
  registerBuff(
    'ability_ether_dmg_',
    teamBuff.combat.dmg_.ether.add(
      cmpGE(
        sum(
          team.common.count.ether,
          team.common.count.withFaction('CunningHares')
        ),
        3,
        bulletsOrFieldHit.ifOn(dm.ability.ether_dmg_)
      )
    )
  ),
  registerBuff(
    'm1_exSpecial_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 1, dm.m1.ex_special_dmg_anomBuildup)
    ),
    cmpGE(char.mindscape, 1, 'infer', '')
  ),
  registerBuff(
    'm1_exSpecial_anomBuildup_',
    ownBuff.combat.anomBuildup_.addWithDmgType(
      'exSpecial',
      cmpGE(char.mindscape, 1, dm.m1.ex_special_dmg_anomBuildup)
    ),
    cmpGE(char.mindscape, 1, 'infer', '')
  ),
  registerBuff(
    'm6_crit_',
    teamBuff.combat.crit_.add(
      cmpGE(char.mindscape, 6, prod(fieldHitsEnemy, percent(dm.m6.crit_)))
    ),
    cmpGE(char.mindscape, 6, 'infer', '')
  )
)
export default sheet

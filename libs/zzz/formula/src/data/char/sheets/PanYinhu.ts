import {
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/PanYinhu'
import {
  allBoolConditionals,
  customHeal,
  notOwnBuff,
  own,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import {
  entriesForChar,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'PanYinhu'

const { char } = own

const { meridian_flow, depleted_qi } = allBoolConditionals(key)

// Only the Additional Ability applies Depleted Qi, so M1 needs its squad too:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/PanYinhu_MathSkill.json#L380-L414
const depletedQi = (dmg_: number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('rupture'),
      team.common.count.withFaction('YunkuiSummit')
    ),
    2,
    depleted_qi.ifOn(dmg_)
  )

const sheet = register(
  key,
  // Handles base stats, StatBoosts and Eidolon 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  customHeal(
    'ultimate_heal',
    prod(
      sum(100, prod(char.chain, 60)),
      sum(percent(1), cmpGE(char.mindscape, 4, percent(dm.m4.heal_)))
    )
  ),
  // Heals a percentage of Max HP per second. This is what Pan Yinhu himself
  // recovers: the data doesn't settle whose Max HP counts for teammates.
  // HakushinData c89ce79, character/1421.json:970 and :1570 (M4), and:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/PanYinhu_ExQTE_RecoverHP.json#L336-L342
  customHeal(
    'ultimate_healOverTime',
    prod(
      own.final.hp,
      sum(percent(0.008), prod(char.chain, percent(0.0005))),
      sum(percent(1), cmpGE(char.mindscape, 4, percent(dm.m4.heal_dot_)))
    )
  ),
  customHeal(
    'm4_heal',
    ...mindscapeGate(
      4,
      prod(
        sum(100, prod(char.chain, 60)),
        sum(percent(1), percent(dm.m4.heal_)),
        percent(dm.m4.heal)
      )
    )
  ),

  // Buffs
  registerBuff(
    'core_sheerForce',
    // From initial ATK. HakushinData c89ce79, character/1421.json:1532,1582, and:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/PanYinhu_ExSP_DimMak.json#L601-L632
    notOwnBuff.combat.sheerForce.add(
      meridian_flow.ifOn(
        min(
          cmpGE(
            char.mindscape,
            6,
            dm.m6.max_sheerForce,
            dm.core.max_sheerForce
          ),
          prod(
            own.initial.atk,
            sum(
              percent(subscript(char.core, dm.core.sheerForce)),
              cmpGE(char.mindscape, 6, percent(dm.m6.sheerForce))
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    // A debuff on the enemy, but the game adds it to the DMG Bonus of each hit.
    // HakushinData c89ce79, character/1421.json:1533, and:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/PanYinhu_MathSkill.json#L455-L494
    teamBuff.combat.common_dmg_.add(depletedQi(dm.ability.dmg_))
  ),
  registerBuff(
    'm1_common_dmg_',
    // HakushinData c89ce79, character/1421.json:1552
    teamBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 1, depletedQi(dm.m1.dmg_))
    )
  )
)
export default sheet

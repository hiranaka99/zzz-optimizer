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
  enemyDebuff,
  notOwnBuff,
  own,
  percent,
  register,
  registerBuff,
  team,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'PanYinhu'

const { char } = own

const { meridian_flow, depleted_qi } = allBoolConditionals(key)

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
  // Heals a percentage of Max HP per second. HakushinData c89ce79,
  // character/1421.json:970 and :1571 (M4), and:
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
    cmpGE(
      char.mindscape,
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
            own.final.atk,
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
    'ability_dmgInc_',
    enemyDebuff.common.dmgInc_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('rupture'),
          team.common.count.withFaction('YunkuiSummit')
        ),
        2,
        depleted_qi.ifOn(dm.ability.dmgInc_)
      )
    )
  ),
  registerBuff(
    'm1_dmgInc_',
    enemyDebuff.common.dmgInc_.add(
      cmpGE(char.mindscape, 1, depleted_qi.ifOn(dm.m1.dmgInc_))
    )
  )
)
export default sheet

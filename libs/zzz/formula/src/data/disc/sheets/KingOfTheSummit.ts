import { stackToken } from '@genshin-optimizer/game-opt/engine'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpEq, cmpGE, sum } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  own,
  percent,
  registerBuff,
  type Tag,
  teamBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'KingOfTheSummit'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { launchExSpecialOrChain } = allBoolConditionals(key)

// The base bonus and the bonus for 50% CRIT Rate are separate modifiers, each with
// `Replace` stacking (ZenlessData 3.4). So the squad gets each once, and either can
// come from a different wearer.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Suit_Ability_50433200.json#L42-L82
const triggered = (bonus: NumNode | number) =>
  cmpGE(
    discCount,
    4,
    cmpEq(own.char.specialty, 'stun', launchExSpecialOrChain.ifOn(bonus))
  )
const baseCritDmg = stackToken<Tag>(
  key,
  triggered(percent(0.15)),
  'baseCritDmg'
)
const highCritCritDmg = stackToken<Tag>(
  key,
  triggered(cmpGE(own.final.crit_, percent(0.5), percent(0.15))),
  'highCritCritDmg'
)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  baseCritDmg.entries,
  highCritCritDmg.entries,
  registerBuff(
    'set4_team_launchExSpecialOrChain_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(sum(baseCritDmg.out, highCritCritDmg.out)),
    showCond4Set
  )
)
export default sheet

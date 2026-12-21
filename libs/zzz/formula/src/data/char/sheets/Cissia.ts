import { cmpGE, type NumNode, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Cissia'
import {
  allBoolConditionals,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Cissia'

/**
 * Numbers that no generated stat carries: they exist only in the skill
 * description text (`char_Cissia_gen.json`). The source is quoted verbatim
 * above each entry: search for it after a data bump and re-check the number.
 * Every other number on this sheet is read from the data map.
 */
const textValues = {
  // Ultimate: Ophidiophobia. Description text: "After using this skill,
  // activate <ct color=#FFFFFF>Ether Veil: Cold-Blooded</ct>, lasting 30s.
  // All squad members' CRIT DMG increases by 5% for the duration."
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1521.json#L1013
  etherVeil_crit_dmg_: 0.05,
} as const

/**
 * `venom`: Venom is held or ran out less than 30s ago. The Core Passive's DEF ignore,
 * Mindscape 1's squad RES ignore and the Additional Ability's CRIT DMG share
 * this timing: the game puts them in the same squad modifier.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Cissia_UniqueSkill.json#L1047-L1094
 *
 * `etherVeil`: the Ultimate's Ether Veil: Cold-Blooded is active.
 */
const { venom, etherVeil } = allBoolConditionals(key)

/**
 * Additional Ability: another Agent is a Stun Agent or shares Cissia's
 * Attribute. Cissia is always one of the Electric Agents counted.
 */
const ability_check = (node: NumNode) =>
  cmpGE(
    sum(team.common.count.withSpecialty('stun'), team.common.count.electric),
    2,
    node
  )

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Ultimate
  registerBuff(
    'etherVeil_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      etherVeil.ifOn(percent(textValues.etherVeil_crit_dmg_))
    )
  ),

  // Additional Ability
  registerBuff(
    'ability_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      ability_check(venom.ifOn(percent(dm.ability.crit_dmg_)))
    )
  ),
  registerBuff(
    'ability_self_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      ability_check(venom.ifOn(percent(dm.ability.self_crit_dmg_)))
    )
  )
)
export default sheet

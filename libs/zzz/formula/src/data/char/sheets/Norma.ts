import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpGE, min, prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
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
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Norma'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own

// --- Additional Ability: Advantage in Numbers (and M2) ---

// 3.4 char_Norma_gen.json: "When another character in your squad is an
// Attack or Rupture character, or shares the same Faction". Norma counts
// once for her Faction, so the check passes at 2 (Aria counts the same way).
// Every effect is gated by ByMathSkillSuccess in the game data.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L66-L115
const ability_check = (value: NumNode | number) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('attack'),
      team.common.count.withSpecialty('rupture'),
      team.common.count.withFaction(data_gen.faction)
    ),
    2,
    value
  )
const { enNahBarrage } = allBoolConditionals(key)
const { techDivide } = allNumConditionals(key, true, 0, dm.ability.maxStacks)

const ability = [
  // Each Tech Divide stack raises the enemy's Stun DMG Multiplier; M2 raises
  // the per-stack value.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L193-L195
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_02.json#L29-L67
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      ability_check(
        prod(
          techDivide,
          cmpGE(
            char.mindscape,
            2,
            percent(dm.m2.stun_),
            percent(dm.ability.stun_)
          )
        )
      )
    )
  ),
  // min(Max, Base + Level × PerLevel), the same form as Sigrid and Robin.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_MathSkill.json#L39
  registerBuff(
    'ability_atk',
    ownBuff.combat.atk.add(
      ability_check(
        enNahBarrage.ifOn(
          min(
            dm.ability.max_atk,
            sum(dm.ability.atk, prod(char.lvl, dm.ability.atkPerLevel))
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      ability_check(enNahBarrage.ifOn(percent(dm.ability.common_dmg_)))
    )
  ),
]

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Additional Ability
  ...ability
)
export default sheet

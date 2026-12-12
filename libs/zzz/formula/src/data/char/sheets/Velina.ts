import { max, min, prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  own,
  ownBuff,
  percent,
  register,
  registerBuffFormula,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'
import { velinaAbloom } from '../velinaAbloom'
import { convertedHit, sweepingBuffs } from '../velinaCyclone'
import { cycloneReductions } from '../velinaCycloneRes'
import { velinaM4 } from '../velinaM4'
import { velinaM6 } from '../velinaM6'
import { windsweptBuffs } from '../velinaTeaParty'

const key: CharacterKey = 'Velina'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

// Breeze in Bloom uses fractional steps of initial Energy Regen.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_UniqueSkill.json#L350-L405
const steps = prod(
  max(0, sum(own.initial.enerRegen, -dm.core.initEnerRegen)),
  1 / dm.core.enerRegenStep
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm, convertedHit),
  velinaAbloom,
  sweepingBuffs,
  velinaM4,
  velinaM6,

  // Buffs
  registerBuffFormula(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      min(
        percent(dm.core.max_common_dmg_),
        prod(steps, percent(dm.core.common_dmg_))
      )
    )
  ),
  registerBuffFormula(
    'core_anomMas',
    ownBuff.combat.anomMas.add(
      min(dm.core.max_anomMas, prod(steps, dm.core.anomMas))
    )
  ),
  windsweptBuffs,
  cycloneReductions
)
export default sheet

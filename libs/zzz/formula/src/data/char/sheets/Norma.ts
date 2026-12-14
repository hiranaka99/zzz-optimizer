import { max, min, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { own, ownBuff, percent, register, registerBuff } from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Norma'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

// Core Passive: Precise Guidance.
// Reads out-of-combat CRIT Rate (`property(Crit)`, not `Crit_Battle`) and
// converts it continuously, with no rounding to whole percents:
// `min(cap, max(0, Crit − 0.5) × ratio)`.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L73-L81
const critSteps = (threshold: number, step: number) =>
  prod(max(0, sum(own.initial.crit_, -threshold)), 1 / step)
const core_crit_dmg_ = min(
  percent(subscript(own.char.core, dm.core.max_crit_dmg_)),
  prod(
    critSteps(dm.core.crit_threshold, dm.core.crit_step),
    percent(subscript(own.char.core, dm.core.crit_dmg_))
  )
)
const core_dazeInc_ = min(
  percent(subscript(own.char.core, dm.core.max_dazeInc_)),
  prod(
    critSteps(dm.core.daze_threshold, dm.core.daze_step),
    percent(subscript(own.char.core, dm.core.dazeInc_))
  )
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Core Passive
  registerBuff('core_crit_dmg_', ownBuff.combat.crit_dmg_.add(core_crit_dmg_)),
  // Only the EX Special Attack, Special Attack and Ultimate anim tags get the
  // Daze bonus; Chain Attacks do not.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L184-L217
  // Unconfirmed (#254): whether turret attacks count as Special or EX Special
  // Attack DMG. Both types get this bonus, so the generator's types are kept.
  // https://github.com/hiranaka99/zzz-optimizer/issues/254
  ...(['exSpecial', 'special', 'ult'] as const).flatMap((type) =>
    ownBuff.combat.dazeInc_.addWithDmgType(type, core_dazeInc_)
  ),
  registerBuff(
    'core_dazeInc_',
    ownBuff.combat.dazeInc_.add(core_dazeInc_),
    'infer',
    false,
    false // Listed here and applied only by the per-type entries above.
  ),
  // In-combat Sheer Force (`property(SkipDefAttack_Battle)`) to flat ATK.
  // As a Stun Agent she gains Sheer Force only from squad buffs, so this does
  // not feed back into itself.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_UniqueSkill.json#L87-L89
  registerBuff(
    'core_atk',
    ownBuff.combat.atk.add(
      min(
        dm.core.max_atk,
        prod(
          own.final.sheerForce,
          dm.core.atk_per_sheerForce,
          1 / dm.core.sheerForce_step
        )
      )
    )
  )
)
export default sheet

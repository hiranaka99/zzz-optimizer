import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/StarlightBilly'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'StarlightBilly'

const { char } = own

const { driveSuppression, exSpecialHit } = allBoolConditionals(key)
const { m4Stacks } = allNumConditionals(key, true, 0, dm.m4.maxStacks)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Buffs
  registerBuff(
    'core_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      driveSuppression.ifOn(percent(subscript(char.core, dm.core.crit_dmg_)))
    )
  ),
  // Any EX Special Attack hit starts it. The game then ignores Physical RES in
  // `OnHitOther`, with no filter on the hit: all of his direct hits, and no
  // Anomaly damage (#378).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/SPBilly_Talent_01.json#L34-L47
  registerBuff(
    'm1_physical_resIgn_',
    ownBuff.combat.direct_resIgn_.physical.add(
      cmpGE(
        char.mindscape,
        1,
        exSpecialHit.ifOn(percent(dm.m1.physical_resIgn_))
      )
    )
  ),
  registerBuff(
    'm4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 4, prod(m4Stacks, percent(dm.m4.crit_dmg_)))
    )
  )
)
export default sheet

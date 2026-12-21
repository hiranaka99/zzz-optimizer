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

const { driveSuppression } = allBoolConditionals(key)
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
  registerBuff(
    'm4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 4, prod(m4Stacks, percent(dm.m4.crit_dmg_)))
    )
  )
)
export default sheet

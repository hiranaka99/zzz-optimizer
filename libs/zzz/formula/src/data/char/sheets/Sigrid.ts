import { cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Sigrid'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const { char } = own
const { aerialPatrolSpear, skyKnight } = allBoolConditionals(key)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  registerBuff(
    'core_stunned_mult_',
    ownBuff.dmg.stunned_mult_.add(
      aerialPatrolSpear.ifOn(isStunned.ifOn(percent(dm.core.stunned_mult_)))
    )
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(
      skyKnight.ifOn(percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, skyKnight.ifOn(percent(dm.m4.common_dmg_)))
    )
  )
)
export default sheet

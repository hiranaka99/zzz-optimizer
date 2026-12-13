import { subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  own,
  ownBuff,
  register,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Aria'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { etherVeil } = allBoolConditionals(key)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(own.char.core, dm.core.anomProf))
  ),
  // Delusion Reprise replaces itself and can outlast Moment of Delusion.
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(etherVeil.ifOn(dm.etherVeil.atk))
  )
)
export default sheet

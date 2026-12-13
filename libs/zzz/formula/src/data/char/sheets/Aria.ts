import { cmpGE, prod, subscript } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  allNumConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Aria'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own
const { etherVeil } = allBoolConditionals(key)
const { fandomPower } = allNumConditionals(
  key,
  true,
  0,
  dm.fandomPower.maxStacks
)
const pitchBonus = prod(fandomPower, percent(dm.fandomPower.anomBuildup_))
// ZenlessData e394577 Aria_Talent_01 OnHitOther. The 3.4 override
// reduces RES for this hit only, increasing its RES multiplier.
const m1Ignore = cmpGE(
  char.mindscape,
  1,
  percent(dm.m1.ether_anomBuildupResIgn_)
)
const buildupRes = ownBuff.formula.enemyAnomBuildupRes_mult_.ether

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // Buffs
  ...(['basic', 'special', 'exSpecial'] as const).flatMap((type) =>
    buildupRes.addWithDmgType(type, m1Ignore)
  ),
  registerBuff(
    'm1_ether_anomBuildupResIgn_',
    buildupRes.add(m1Ignore),
    cmpGE(char.mindscape, 1, 'infer', ''),
    false,
    false
  ),
  ...dm.basic.BasicAttackPerfectPitch.map((_, index) =>
    ownBuff.combat.anomBuildup_.ether
      .name(`BasicAttackPerfectPitch_${index}`)
      .add(pitchBonus)
  ),
  registerBuff(
    'fandomPower_anomBuildup_',
    ownBuff.combat.anomBuildup_.ether.add(pitchBonus),
    'infer',
    false,
    false
  ),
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

import { cmpGE, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { corruptionExtension } from '../../common/vortexTiming'
import {
  allBoolConditionals,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Aria'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { count } = team.common
const { etherVeil } = allBoolConditionals(key)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // 3.4 char_Aria_gen.json:221–227. Aria counts once for her specialty
  // and once for her faction. Any further match enables one squad extension.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_MathSkill.json#L53-L92
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L16059-L16064
  registerBuff(
    'ability_corruptionExtension',
    corruptionExtension.add(
      cmpGE(
        sum(
          count.withSpecialty('stun'),
          count.withSpecialty('support'),
          count.withSpecialty('anomaly'),
          count.withFaction(data_gen.faction)
        ),
        3,
        dm.ability.corruptionExtension
      )
    ),
    'infer',
    true
  ),

  // Delusion Reprise replaces itself and can outlast Moment of Delusion.
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(etherVeil.ifOn(dm.etherVeil.atk))
  )
)
export default sheet

import { cmpGE, max, prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Promeia'
import {
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Promeia'

const { char } = own

// Core Passive: Thief of Flames. It reads out-of-combat Anomaly Mastery
// (`property(ElementAbnormalPower)`, not `ElementAbnormalPower_Battle`), with
// no rounding and no cap.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L403-L423
const anomMasOverThreshold = max(
  0,
  sum(own.initial.anomMas, -dm.core.anomMas_threshold)
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // The Core Passive adds in-combat AP (`Actor_ElementMysteryDelta`).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L459-L461
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(
      prod(anomMasOverThreshold, dm.core.anomProf_per_anomMas)
    )
  ),
  // `Actor_BuffDamageRatio` on every squad member's Abloom hits, so it
  // multiplies separately from DMG Bonus.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L489-L510
  registerBuff(
    'core_abloom_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'abloom',
      prod(anomMasOverThreshold, percent(dm.core.abloom_buff_per_anomMas))
    )
  ),

  // Mindscape 2 also adds in-combat AP.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_Talent_02.json#L73-L79
  registerBuff(
    'm2_anomProf',
    ownBuff.combat.anomProf.add(cmpGE(char.mindscape, 2, dm.m2.anomProf))
  )
)
export default sheet

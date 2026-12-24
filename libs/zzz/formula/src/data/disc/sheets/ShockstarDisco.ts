import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { namedEntries, own, ownBuff, registerBuff } from '../../util'
import { entriesForDisc, registerDisc, sharedDmgTypeBonus } from '../util'

const key: DiscSetKey = 'ShockstarDisco'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const set4_daze_ = cmpGE(discCount, 4, 0.2)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Passives
  // Listed once, and applied per damage type
  registerBuff(
    'set4_basic_dash_dodgeCounter_daze_',
    ownBuff.combat.dazeInc_.add(set4_daze_),
    showCond4Set,
    undefined,
    false
  ),
  namedEntries(
    'set4_basic_dash_dodgeCounter_daze_',
    sharedDmgTypeBonus(
      ownBuff.combat.dazeInc_,
      ['basic', 'dash', 'dodgeCounter'],
      set4_daze_
    )
  )
)
export default sheet

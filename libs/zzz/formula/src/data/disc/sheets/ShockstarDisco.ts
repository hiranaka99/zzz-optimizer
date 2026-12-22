import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff, registerBuff } from '../../util'
import { entriesForDisc, registerDisc, sharedDmgTypeBonus } from '../util'

const key: DiscSetKey = 'ShockstarDisco'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const set4_daze_ = sharedDmgTypeBonus(
  ownBuff.combat.dazeInc_,
  ['basic', 'dash', 'dodgeCounter'],
  cmpGE(discCount, 4, 0.2)
)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Passives
  registerBuff('set4_basic_daze_', set4_daze_.basic, showCond4Set),
  registerBuff('set4_dash_daze_', set4_daze_.dash, showCond4Set),
  registerBuff('set4_dodgeCounter_daze_', set4_daze_.dodgeCounter, showCond4Set)
)
export default sheet

import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  own,
  percent,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'ProtoPunk'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { def_assist_or_evasive_assist } = allBoolConditionals(key)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  // "All squad members deal 15% increased DMG", ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/31900.json#L5
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/SuitAbility/Suit_Ability_50431900.json#L52-L71
  registerBuff(
    'set4_cond_def_assist_or_evasive_assist_dmg_',
    teamBuff.combat.common_dmg_.addOnce(
      key,
      cmpGE(discCount, 4, def_assist_or_evasive_assist.ifOn(percent(0.15)))
    ),
    showCond4Set
  )
)
export default sheet

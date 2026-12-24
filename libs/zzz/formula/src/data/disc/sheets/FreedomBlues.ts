import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { allBoolConditionals, enemyDebuff, own, registerBuff } from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'FreedomBlues'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { exSpecialHit } = allBoolConditionals(key)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  registerBuff(
    'anomBuildupRes_',
    // The game lowers only the RES to the wearer's Attribute, once per Attribute
    // (ZenlessData 3.4, #684). This sheet lowers every RES once: right for the
    // wearers' Attributes, but it covers the other Attributes too.
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/SuitAbility/Suit_Ability_50431300.json#L13-L178
    enemyDebuff.common.anomBuildupRes_.addOnce(
      key,
      cmpGE(discCount, 4, exSpecialHit.ifOn(-0.2))
    ),
    showCond4Set
  )
)
export default sheet

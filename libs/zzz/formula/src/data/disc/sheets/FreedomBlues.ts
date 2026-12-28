import { stackToken } from '@genshin-optimizer/game-opt/engine'
import { cmpEq, cmpGE } from '@genshin-optimizer/pando/engine'
import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  enemyDebuff,
  own,
  registerBuff,
  type Tag,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key = 'FreedomBlues'
const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')
const { exSpecialHit } = allBoolConditionals(key)
const reduction = cmpGE(discCount, 4, exSpecialHit.ifOn(-0.2))

// ZZZ 3.4 checks the wearer's base Attribute and replaces each reduction
// independently. Lumiflux (300) has no matching modifier, even during Flux.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/31300.json#L5
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/SuitAbility/Suit_Ability_50431300.json#L13-L178
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/DamageElementConfigTemplateTb.json#L14-L178
const sheet = registerDisc(
  key,
  entriesForDisc(key),
  allAttributeAnomalyKeys.flatMap((attribute) => {
    const { entries, out } = stackToken<Tag>(
      key,
      cmpEq(own.char.attribute, attribute, reduction),
      attribute
    )
    return [
      ...entries,
      ...registerBuff(
        `${attribute}_anomBuildupRes_`,
        enemyDebuff.common.anomBuildupRes_[attribute].add(out),
        cmpEq(own.char.attribute, attribute, showCond4Set, '')
      ),
    ]
  })
)
export default sheet

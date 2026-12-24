import { cmpEq, cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { squadEtherVeilOn } from '../../char/squadEtherVeil'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'WhiteWaterBallad'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { inEtherVeil, activateExtendVeil } = allBoolConditionals(key)

// The equipper needs to be in a zone with the generic tag `ThemeSpace`, see
// `squadEtherVeilOn`. `inEtherVeil` stands for any Ether Veil without a toggle
// of its own, and for the 15s after leaving one. The zone's modifier is `Unique`
// and the one with the CRIT Rate `Replace`, so a second Ether Veil adds nothing.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/33500.json#L5
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Suit_Ability_50433500.json#L2-L14
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Suit_Ability_50433500.json#L65-L91
const inAnyEtherVeil = squadEtherVeilOn(inEtherVeil)

// Only an Ether Veil that the equipper activates or extends counts here
// (`OnThemeSpaceStartByCaster`, `OnThemeSpaceProlongByCaster`), so one that is
// on in the squad doesn't turn this on.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Suit_Ability_50433500.json#L34-L63
const activateExtendVeilBonus = cmpGE(
  discCount,
  4,
  cmpEq(own.char.specialty, 'attack', activateExtendVeil.ifOn(percent(0.1)))
)

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  registerBuff(
    'set4_inEtherVeil_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(discCount, 4, cmpGE(inAnyEtherVeil, 1, percent(0.1)))
    ),
    showCond4Set
  ),
  registerBuff(
    'set4_activateExtendVeil_crit_',
    ownBuff.combat.crit_.add(activateExtendVeilBonus),
    showCond4Set
  ),
  registerBuff(
    'set4_atk_',
    ownBuff.combat.atk_.add(activateExtendVeilBonus),
    showCond4Set
  )
)
export default sheet

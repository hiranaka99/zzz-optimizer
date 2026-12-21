import { prod, sum } from '@genshin-optimizer/pando/engine'
import type { TagMapNodeEntries } from '../util'
import { own, ownBuff, percent } from '../util'

import { anomalyDamage } from './dmg'
import { vortexInputs, withVortexAttribution } from './vortexAttribution'

const data: TagMapNodeEntries = [
  // Formula calculations
  ownBuff.formula.standardDmg.add(
    sum(own.formula.standardDmgBase, own.final.flat_dmg)
  ),
  ownBuff.formula.standardDmg.add(own.dmg.crit_mult_),
  // Reread to flatten the formula
  ownBuff.formula.standardDmg.reread(ownBuff.dmg.shared),
  // Only direct hits (standard, sheer, sharp) take the Direct DMG Multiplier
  ownBuff.formula.standardDmg.add(own.dmg.direct_dmg_mult_),
  ownBuff.formula.standardDmg.add(own.dmg.direct_def_mult_),

  ownBuff.formula.sheerDmg.add(own.formula.sheerDmgBase),
  ownBuff.formula.sheerDmg.add(own.dmg.crit_mult_),
  // Reread to flatten the formula
  ownBuff.formula.sheerDmg.reread(ownBuff.dmg.shared),
  ownBuff.formula.sheerDmg.add(own.dmg.direct_dmg_mult_),
  ownBuff.formula.sheerDmg.add(own.dmg.sheer_mult_),

  ownBuff.formula.sharpDmg.add(own.formula.sharpDmgBase),
  ownBuff.formula.sharpDmg.add(own.dmg.laceration_mult_),
  // Reread to flatten the formula
  ownBuff.formula.sharpDmg.reread(ownBuff.dmg.shared),
  ownBuff.formula.sharpDmg.add(own.dmg.direct_dmg_mult_),
  ownBuff.formula.sharpDmg.add(own.dmg.sharp_def_mult_),
  ownBuff.formula.sharpDmg.add(own.dmg.sharp_mult_),

  ...vortexInputs,
  ownBuff.formula.anomalyDmg.add(withVortexAttribution(anomalyDamage())),

  ownBuff.formula.shield.add(
    prod(own.formula.shieldBase, sum(percent(1), own.final.shield_))
  ),

  ownBuff.formula.heal.add(own.formula.healBase),

  // Derived DMG is built from the final DMG of other hits (see `hitDmg`),
  // so every multiplier is already applied and nothing is applied again
  ownBuff.formula.derivedDmg.add(own.formula.derivedDmgBase),
]
export default data

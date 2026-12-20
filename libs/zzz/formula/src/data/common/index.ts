import { isIn } from '@genshin-optimizer/common/util'
import { cmpEq, max, min, prod, sum } from '@genshin-optimizer/pando/engine'
import type { TagMapNodeEntries } from '../util'
import {
  flatAndPercentStats,
  nonFlatAndPercentStats,
  own,
  ownBuff,
  percent,
  reader,
} from '../util'
import anomaly from './anomaly'
import anomalyBuildup from './anomalyBuildup'
import daze from './daze'
import dmg from './dmg'
import prep from './prep'

const data: TagMapNodeEntries = [
  ...dmg,
  ...prep,
  ...anomalyBuildup,
  ...anomaly,
  ...daze,

  reader.withTag({ sheet: 'iso', et: 'own' }).reread(reader.sheet('custom')),
  reader.withTag({ sheet: 'agg', et: 'own' }).reread(reader.sheet('custom')),

  // Windswept applies once per recipient, regardless of squad size.
  ownBuff.combat.direct_dmg_.sheet('agg').reread(reader.sheet('anomaly')),
  reader
    .withTag({ sheet: 'agg', et: 'teamBuff' })
    .reread(reader.sheet('anomaly')),

  // convert sheet:<char> to sheet:agg for accumulation
  // sheet:<wengine> is reread in src/util.ts:wengineTagMapNodeEntries()
  // sheet:<disc> is reread in src/util.ts:discTagMapNodeEntries()
  reader.sheet('agg').reread(reader.sheet('char')),

  // For stats with a flat and percent variant
  // initial x += base x * initial x%
  ...flatAndPercentStats.map((s) =>
    ownBuff.initial[s].add(
      prod(own.base[s], sum(percent(1), own.initial[`${s}_`]))
    )
  ),

  // For stats with a flat and percent variant
  // final x += initial X * combat X% + combat X
  ...flatAndPercentStats.map((s) =>
    ownBuff.final[s].add(
      sum(
        prod(own.initial[s], sum(percent(1), own.combat[`${s}_`])),
        own.combat[s]
      )
    )
  ),

  // For stats with only 1 variant
  // initial x += base X; assuming base exists for that stat
  // Except sheer force because we gotta calculate that all funky
  ...nonFlatAndPercentStats
    .filter((s): s is keyof typeof ownBuff.base =>
      isIn(Object.keys(ownBuff.base), s)
    )
    .map((s) => ownBuff.initial[s].add(ownBuff.base[s], true)),
  // final x += initial X + combat X
  ...nonFlatAndPercentStats
    .filter((s) => s !== 'sheerForce')
    .map((s) => ownBuff.final[s].add(sum(own.initial[s], own.combat[s]), true)),

  // Do proper initial/combat/final sheer force calcs. Every Rupture agent's
  // Core Passive converts 30% of ATK and 10% of HP into Sheer Force.
  // initial sheerForce = initial atk * 0.3 + initial hp * 0.1
  ownBuff.initial.sheerForce.add(
    cmpEq(
      own.char.specialty,
      'rupture',
      sum(
        prod(own.initial.atk, percent(0.3)),
        prod(own.initial.hp, percent(0.1))
      )
    )
  ),
  // Use the gains directly. Subtracting initial from final loses their
  // correlation in solver intervals and makes increasing stats look harmful.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/YiXuan_UniqueSkill.json#L11-L18
  ownBuff.combat.sheerForce.add(
    cmpEq(
      own.char.specialty,
      'rupture',
      sum(
        prod(
          sum(prod(own.initial.atk, own.combat.atk_), own.combat.atk),
          percent(0.3)
        ),
        prod(
          sum(prod(own.initial.hp, own.combat.hp_), own.combat.hp),
          percent(0.1)
        )
      )
    )
  ),
  // final sheerForce = initial + combat
  ownBuff.final.sheerForce.add(
    sum(own.initial.sheerForce, own.combat.sheerForce)
  ),

  // Capped CR = Max(Min(Final CR, 1), 0)
  ownBuff.common.cappedCrit_.add(
    max(min(own.final.crit_, percent(1)), percent(0))
  ),
  ownBuff.common.anom_cappedCrit_.add(
    max(min(own.final.anom_crit_, percent(1)), percent(0))
  ),

  // Default conditionals to 0
  reader.with('qt', 'cond').add(0),
]
export default data

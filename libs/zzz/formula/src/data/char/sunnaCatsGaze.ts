import {
  cmpGE,
  cmpGT,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import { type CharacterDatum, mappedStats } from '@genshin-optimizer/zzz/stats'
import { allStatics, customDmg, own, ownBuff, statScaledBaseDmg } from '../util'
import { remielleDirectDmg } from './remielleFlux'

const { core, m2 } = mappedStats.char.Sunna
const sunna = { src: 'Sunna', dst: 'Sunna' } as const
const { catsGazeAttack, catsGazeAnomaly, catsGazeCritDmg_ } =
  allStatics('Sunna')
const coreLevel = own.char.core.withTag(sunna)
const mindscape = own.char.mindscape.withTag(sunna)

// The trigger upgrade is independent of the Veil ATK buff.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_Talent_02.json#L81-L172
export const catsGazeTeamData = [
  catsGazeAttack.add(
    sum(
      subscript(coreLevel, core.catsGazeAttack),
      cmpGE(mindscape, 2, m2.catsGazeAttack)
    )
  ),
  catsGazeAnomaly.add(
    sum(
      subscript(coreLevel, core.catsGazeAnomaly),
      cmpGE(mindscape, 2, m2.catsGazeAnomaly)
    )
  ),
  catsGazeCritDmg_.add(subscript(coreLevel, core.catsGazeCritDmg_)),
]

// Divide the combined multiplier, then count the complete standard hit three
// times so each hit includes flat DMG. No skill or damage type is verified.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill.json#L153-L170
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_Bullet_Attack.json#L47-L60
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_Bullet_Anomaly.json#L47-L60
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_DamageManager.json#L23-L113
export function catsGaze({ specialty, attribute }: CharacterDatum) {
  if (specialty !== 'attack' && specialty !== 'anomaly') return []
  const hits = 3
  const anomaly = specialty === 'anomaly'
  const multiplier = anomaly ? catsGazeAnomaly.sum : catsGazeAttack.sum
  const damage = attribute === 'lumiflux' ? remielleDirectDmg : customDmg
  return damage(
    'catsGaze',
    { attribute },
    statScaledBaseDmg(own.final.atk, prod(multiplier, 1 / hits)),
    { cond: cmpGT(multiplier, 0, 'infer', '') },
    ownBuff.formula.standardDmg.add(cmpGT(multiplier, 0, hits)),
    ...(anomaly
      ? [
          ownBuff.common.guaranteedCrit.add(1),
          ownBuff.combat.crit_dmg_.add(catsGazeCritDmg_.sum),
        ]
      : [])
  )
}

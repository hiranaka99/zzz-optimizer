import {
  cmpGE,
  cmpGT,
  prod,
  subscript,
  sum,
  tag,
} from '@genshin-optimizer/pando/engine'
import dm from '@genshin-optimizer/zzz/stats/char/team/Sunna'
import type { CharacterDatum } from '@genshin-optimizer/zzz/stats/character'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  allBoolConditionals,
  allStatics,
  customDmg,
  namedEntries,
  own,
  ownBuff,
  percent,
  statScaledBaseDmg,
} from '../util'
import { remielleDirectDmg } from './remielleFlux'

const { core, m2, m6 } = dm
const sunna = { src: 'Sunna', dst: 'Sunna' } as const
const { catsGazeAttack, catsGazeAnomaly, catsGazeCritDmg_, catsGazeDmg_ } =
  allStatics('Sunna')
const coreLevel = own.char.core.withTag(sunna)
const mindscape = own.char.mindscape.withTag(sunna)

// Only the two Cat’s Gaze bullets get the team DMG Bonus.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_Talent_04.json#L40-L90
const { focusedCreation } = allBoolConditionals('Sunna')
export const focused = cmpGE(own.char.mindscape, 6, focusedCreation.ifOn(1))
export const focusedGazeBonus = prod(focused, percent(m6.catsGazeDmg_))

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
  // Not listed on her sheet, but named after the Core Passive.
  ...namedEntries(
    'core_catsGazeCritDmg_',
    catsGazeCritDmg_.add(subscript(coreLevel, core.catsGazeCritDmg_))
  ),
  ...namedEntries(
    'm6_catsGazeDmg_',
    catsGazeDmg_.add(tag(focusedGazeBonus, sunna))
  ),
]

// Divide the combined multiplier, then count the complete standard hit three
// times so each hit includes flat DMG. No skill or damage type is verified.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill.json#L153-L170
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_Bullet_Attack.json#L47-L60
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_Bullet_Anomaly.json#L47-L60
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_DamageManager.json#L23-L113
// The bonuses are read as Sunna's, so the damage tooltip credits them to her.
export function catsGaze({ id, specialty, attribute }: CharacterDatum) {
  const self = id === getCharacterMeta('Sunna').id
  if (!self && specialty !== 'attack' && specialty !== 'anomaly') return []
  const hits = 3
  const anomaly = specialty === 'anomaly'
  const multiplier = anomaly ? catsGazeAnomaly.sum : catsGazeAttack.sum
  // Sunna uses the Attack bullet only during Focused Creation!
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill.json#L1265-L1299
  const eligible = self ? focused : multiplier
  const damage = attribute === 'lumiflux' ? remielleDirectDmg : customDmg
  return damage(
    'catsGaze',
    { attribute },
    statScaledBaseDmg(own.final.atk, prod(multiplier, 1 / hits)),
    { cond: cmpGT(eligible, 0, 'infer', '') },
    ownBuff.formula.standardDmg.add(cmpGT(eligible, 0, hits)),
    ...namedEntries(
      'm6_catsGazeDmg_',
      ownBuff.combat.common_dmg_.add(catsGazeDmg_.withTag(sunna).sum)
    ),
    ...(anomaly
      ? [
          ownBuff.common.guaranteedCrit.add(1),
          ownBuff.combat.crit_dmg_.add(catsGazeCritDmg_.withTag(sunna).sum),
        ]
      : [])
  )
}

import {
  cmpGE,
  cmpGT,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import { type CharacterDatum, mappedStats } from '@genshin-optimizer/zzz/stats'
import { allStatics, customDmg, own, ownBuff, statScaledBaseDmg } from '../util'

const { core, m2 } = mappedStats.char.Sunna
const sunna = { src: 'Sunna', dst: 'Sunna' } as const
const { catsGazeAttack } = allStatics('Sunna')

// The trigger upgrade is independent of the Veil ATK buff.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_Talent_02.json#L81-L172
export const catsGazeTeamMultiplier = catsGazeAttack.add(
  sum(
    subscript(own.char.core.withTag(sunna), core.catsGazeAttack),
    cmpGE(own.char.mindscape.withTag(sunna), 2, m2.catsGazeAttack)
  )
)

// Divide the combined multiplier, then count the complete standard hit three
// times so each hit includes flat DMG. No skill or damage type is verified.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill.json#L153-L170
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_Bullet_Attack.json#L47-L60
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill_DamageManager.json#L23-L113
export function catsGaze({ specialty, attribute }: CharacterDatum) {
  if (specialty !== 'attack') return []
  const hits = 3
  const attack = catsGazeAttack.sum
  return customDmg(
    'catsGaze',
    { attribute },
    statScaledBaseDmg(own.final.atk, prod(attack, 1 / hits)),
    { cond: cmpGT(attack, 0, 'infer', '') },
    ownBuff.formula.standardDmg.add(cmpGT(attack, 0, hits))
  )
}

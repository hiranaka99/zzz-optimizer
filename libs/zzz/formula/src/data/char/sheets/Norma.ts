import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  customDmg,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  type TagMapNodeEntry,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Norma'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

// Mindscapes 1 and 6
const { warheadHit } = allBoolConditionals(key)
// ZenlessData e3945772, Norma_Talent_04.json: M6 raises the Daze of the
// Armor-Piercing Warheads and the DMG of the High-Explosive Warheads from both
// En-Nah Barrage and the turret missile bay (Explosive Experiment).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_04.json#L100-L136
// Hit order follows the skill params: En-Nah Barrage is Shot, Armor-Piercing,
// High-Explosive, then the Extended per-second versions of those three;
// Explosive Experiment is Additional Armor-Piercing, then High-Explosive.
const m6_ap_dazeInc_ = ownBuff.combat.dazeInc_.add(
  cmpGE(own.char.mindscape, 6, percent(dm.m6.ap_dazeInc_))
)
const m6_he_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(own.char.mindscape, 6, percent(dm.m6.he_dmg_))
)
type WarheadAbility =
  | 'EXSpecialAttackEnNahBarrage'
  | 'EXSpecialAttackExplosiveExperiment'
function warheadHits(
  hits: ReadonlyArray<readonly [WarheadAbility, number]>,
  bonus: TagMapNodeEntry
) {
  return hits.map(([ability, hit]) =>
    dmgDazeAndAnomOverride(
      dm,
      'special',
      ability,
      hit,
      // Unconfirmed (#254): whether turret attacks count as Special or EX
      // Special Attack DMG. Keeps the generator's types.
      // https://github.com/hiranaka99/zzz-optimizer/issues/254
      { ...getBaseTag(data_gen), damageType1: 'exSpecial' },
      'atk',
      undefined,
      bonus
    )
  )
}
// The warhead hit overrides apply these bonuses. Only list them on the sheet here.
function listWarheadBonus(name: string, bonus: TagMapNodeEntry) {
  return registerBuff(
    name,
    bonus,
    cmpGE(own.char.mindscape, 6, 'infer', ''),
    false,
    false
  )
}

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Mindscape 6: Armor-Piercing, then High-Explosive Warheads
    ...warheadHits(
      [
        ['EXSpecialAttackEnNahBarrage', 1],
        ['EXSpecialAttackEnNahBarrage', 4],
        ['EXSpecialAttackExplosiveExperiment', 0],
      ],
      m6_ap_dazeInc_
    ),
    ...warheadHits(
      [
        ['EXSpecialAttackEnNahBarrage', 2],
        ['EXSpecialAttackEnNahBarrage', 5],
        ['EXSpecialAttackExplosiveExperiment', 1],
      ],
      m6_he_dmg_
    )
  ),

  // Mindscapes 1 and 6
  registerBuff(
    'm1_resRed_',
    enemyDebuff.common.resRed_.add(
      cmpGE(own.char.mindscape, 1, warheadHit.ifOn(percent(dm.m1.resRed_)))
    )
  ),
  listWarheadBonus('m6_ap_dazeInc_', m6_ap_dazeInc_),
  listWarheadBonus('m6_he_dmg_', m6_he_dmg_),
  // ZenlessData e3945772, Norma_Talent_04.json: missile DMG is a multiple of
  // in-combat ATK, considered Ultimate DMG.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Norma_Talent_04.json#L60-L92
  // Unconfirmed (#257): no source gives the missiles Daze or Anomaly Buildup,
  // so only DMG is modelled.
  // https://github.com/hiranaka99/zzz-optimizer/issues/257
  ...customDmg(
    'm6_dmg',
    { ...getBaseTag(data_gen), damageType1: 'ult' },
    cmpGE(own.char.mindscape, 6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  )
)
export default sheet

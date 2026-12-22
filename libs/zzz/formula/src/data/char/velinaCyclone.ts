import {
  cmpEq,
  cmpGE,
  cmpGT,
  cmpNE,
  dynTag,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import dm from '@genshin-optimizer/zzz/stats/char/Velina'
import {
  allListConditionals,
  customDmg,
  listingItem,
  namedEntries,
  own,
  ownBuff,
  percent,
  reader,
  registerBuff,
} from '../util'
import { inferDamageType, skillHitBases } from './util'
import { ifTeaParty } from './velinaTeaParty'

// One locked Tint per Cyclone. Velina deals the Lumen hit herself.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_WindRegion_Controller.json#L416-L720
const tints = ['fire', 'ice', 'electric', 'physical', 'ether', 'lumiflux']
const { chromaticTint } = allListConditionals('Velina', tints)
const tint = cmpGE(tints.length, chromaticTint.value, chromaticTint.value)
const attribute = subscript(tint, ['', ...tints])
const ordinaryTint = cmpNE(attribute, 'lumiflux', tint)
const name = 'SweepingCyclone_1'

/** The DMG base of `share` of a Special row's DMG Multiplier, growth included */
function dmgShare(
  row: Parameters<typeof skillHitBases>[0],
  share: number
): NumNode {
  return skillHitBases(
    {
      ...row,
      DamagePercentage: row.DamagePercentage * share,
      DamagePercentageGrowth: row.DamagePercentageGrowth * share,
    },
    'atk',
    'special'
  ).dmgBase
}

// SmallWind _01 hits up to six times. The _02 explosion deals four ticks'
// worth of damage. Both are included in row 1561021 (CondensedCyclone_0).
// Only the total has verified Daze and buildup.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_SmallWind_Bullet.json#L48-L81
// https://github.com/hiranaka99/zzz-optimizer/issues/278#issuecomment-7871199967
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1043-L1065
function condensedHit(hit: string, share: number) {
  return customDmg(
    hit,
    {
      attribute: 'wind',
      damageType1: inferDamageType('Velina', 'CondensedCyclone'),
      skillType1: 'specialSkill',
    },
    dmgShare(dm.special.CondensedCyclone[0], share)
  )
}

export const condensedHits = [
  ...condensedHit('CondensedCyclone_1', 0.1),
  ...condensedHit('CondensedCyclone_2', 0.4),
]

// Both OnHitOther filters include the Wind tick and the five ordinary Tints.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_MathSkill.json#L117-L168
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_Talent_01.json#L42-L66
const daze = ifTeaParty(
  sum(
    percent(dm.ability.sweepingDaze_),
    cmpGE(own.char.mindscape, 1, percent(dm.m1.sweepingDaze_))
  )
)
const buildup = ifTeaParty(percent(dm.ability.sweepingBuildup_))
export const sweepingBuffs = [
  ...registerBuff(
    'ability_sweeping_dazeInc_',
    ownBuff.combat.dazeInc_.add(daze),
    'infer',
    false,
    false
  ),
  ...registerBuff(
    'ability_sweeping_anomBuildup_',
    ownBuff.combat.anomBuildup_.add(buildup),
    'infer',
    false,
    false
  ),
  ...namedEntries(
    'ability_sweeping_dazeInc_',
    ownBuff.combat.dazeInc_.name('SweepingCyclone_0').add(daze),
    ownBuff.combat.dazeInc_.name(name).add(cmpGT(ordinaryTint, 0, daze))
  ),
  ...namedEntries(
    'ability_sweeping_anomBuildup_',
    ownBuff.combat.anomBuildup_.name('SweepingCyclone_0').add(buildup),
    ownBuff.combat.anomBuildup_.name(name).add(cmpGT(ordinaryTint, 0, buildup))
  ),
]

// An ordinary Tint hit deals row 1561020 × 0.2, as the game's single-hit
// description states: 39.08% at Special 12. The generated row includes the
// × 0.2. The Ice Tint matched it from Eye of the Storm and a Windbite summon,
// with and without Ice Contamination and on CRIT. The raw 195.4% predicts five
// times the observed damage. Fire, Electric, Physical and Ether are unmeasured
// and assumed to match.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1014-L1030
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AvatarSkillDesTemplateTb.json#L51912-L51924
// https://github.com/hiranaka99/zzz-optimizer/issues/271#issuecomment-7891444823
//
// Buildup undoes the × 0.2 (the row's Daze is 0): the M0 captures cannot
// tell 112.5 from 22.5 raw buildup, so M2's value is provisional.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L1708-L1710
const singleHitShare = 0.2
const ordinary = skillHitBases(dm.special.SweepingCyclone[1], 'atk', 'special')
const lumiflux = skillHitBases(dm.lumifluxTint, 'atk', 'special')
const dmgBase = cmpEq(attribute, 'lumiflux', lumiflux.dmgBase, ordinary.dmgBase)

// Keep one saved target per dimension. Resolve the whole hit under its Tint
// so attribute bonuses and enemy modifiers both use the same attribute.
// Tints share the Wind tick's Special classification. Four-piece Chaos Jazz's
// EX Special bonus reached neither the Ice nor the Lumiflux Tint. Fire,
// Electric, Physical and Ether, and Windbite-created Sweeping Cyclones, are
// unmeasured and assumed to match through the shared saved target.
// https://github.com/hiranaka99/zzz-optimizer/issues/274#issuecomment-7890421022
// https://github.com/hiranaka99/zzz-optimizer/issues/274#issuecomment-7890504877
function tinted(
  q: 'standardDmg' | 'dazeBuildup' | 'anomBuildup',
  active: NumNode
) {
  const target = reader.name(name).withTag({
    et: 'display',
    qt: 'formula',
    q,
    damageType1: inferDamageType('Velina', 'SweepingCyclone'),
    skillType1: 'specialSkill',
  })
  return [
    ownBuff.listing.formulas.add(
      listingItem(target, cmpGT(active, 0, 'infer', ''))
    ),
    target.add(cmpGT(active, 0, dynTag(own.formula[q], { attribute }))),
  ]
}

// SweepingCyclone_1 is one Wind tick. Sweeping Cyclone lasts 5s and ticks
// every 0.5s: ability row 15611001 overrides the controller's 0.2s default.
// The dump also adds a 0.55s startup to the summon's lifetime. The landed hit
// count is unmeasured, so no full-cast estimate is derived from this.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1561.json#L719-L720
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AbilityConfigTemplateTb.json#L17484-L17487
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_WindRegion_Controller.json#L2-L7
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_WindRegion_Controller.json#L813-L820
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_WindRegion.json#L165-L173
// https://github.com/hiranaka99/zzz-optimizer/issues/281#issuecomment-7868501461
//
// Each tick reads Velina's live ATK, not a snapshot at creation: when her 25%
// ATK bonus expired mid-summon, later ticks fell to 80%. A rotation spanning
// a buff's expiry must evaluate early and late ticks separately. Only ATK loss
// on a manual summon was measured. Windbite's summon shares its settings, so
// it is assumed to match. Refresh timing for CRIT, Impact, Mastery, AP and
// buffs gained after creation is unmeasured.
// https://github.com/hiranaka99/zzz-optimizer/issues/275#issuecomment-7890088812
export const convertedHit = {
  special: {
    SweepingCyclone: {
      1: [
        tinted('standardDmg', tint),
        tinted('dazeBuildup', ordinaryTint),
        // M2 allows only ordinary buildup and mutes its Anomaly Effect Strength.
        // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Velina_UniqueSkill.json#L553-L597
        tinted('anomBuildup', cmpGE(own.char.mindscape, 2, ordinaryTint)),
        [
          ownBuff.formula.standardDmgBase.name(name).add(dmgBase),
          ownBuff.formula.dazeBuildupBase.name(name).add(ordinary.dazeBase),
          ownBuff.formula.anomBuildupBase
            .name(name)
            .add(prod(ordinary.anomBase, 1 / singleHitShare)),
        ],
      ],
    },
  },
}

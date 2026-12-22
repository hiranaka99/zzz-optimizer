import { prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import zhao from '@genshin-optimizer/zzz/stats/char/Zhao'
import { own, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'
import { partShare } from './util'

// Remove DEF and CRIT so unbuffed damage is ATK × DMG Multiplier.
function solo(member: SquadMember) {
  return squad(
    [{ ...member, stats: [ownBuff.combat.defIgn_.add(1)] }],
    [],
    'nonCrit'
  )
}

/** The hits of an ability a player can pick, with their multipliers. */
function multipliers(
  key: CharacterKey,
  ability: string,
  level: number,
  potential: number
) {
  const skills = Object.fromEntries(
    ['basic', 'dodge', 'special', 'assist', 'chain'].map((s) => [s, level])
  )
  const build = solo({ key, skills, potential })
  const view = build.calc.withTag({ src: key, dst: key })
  const per = {
    standardDmg: build.final(key, 'atk'),
    dazeBuildup: build.final(key, 'impact'),
    anomBuildup: build.final(key, 'anomMas') / 100,
  }
  const hits: Record<string, number>[] = []
  for (const read of view.listFormulas(own.listing.formulas)) {
    const index = read.tag.name?.match(`^${ability}_(\\d+)$`)?.[1]
    const q = read.tag.q as keyof typeof per
    if (index) (hits[+index] ??= {})[q] = view.compute(read).val / per[q]
  }
  return hits
}

// In-game rows and raw values: 3.4 HakushinData c89ce79, character/<id>.json.
// [DMG, Daze, Anomaly Buildup] per row. Buildup does not grow with the level.
it.each<
  [
    CharacterKey,
    string,
    string,
    {
      lv1: number[][]
      lv12: number[][]
      dmgBonus?: number
      dazeBonus?: number
      /** 0 by default */
      potential?: number
    },
  ]
>([
  [
    'AstraYao',
    'BasicAttackInterlude',
    'five hits, the 3rd and 5th twice (1311005 * 2)',
    {
      lv1: [
        [0.55, 0.484, 0.1759],
        [0.55, 0.484, 0.1759],
        [1.1, 0.968, 0.3518],
        [0.55, 0.484, 0.1759],
        [1.1, 0.968, 0.3518],
      ],
      lv12: [
        [1.1, 0.726, 0.1759],
        [1.1, 0.726, 0.1759],
        [2.2, 1.452, 0.3518],
        [1.1, 0.726, 0.1759],
        [2.2, 1.452, 0.3518],
      ],
    },
  ],
  [
    'AstraYao',
    'BasicAttackChorus',
    'four Tremolos (1311005 * 4)',
    { lv1: [[2.2, 1.936, 0.7036]], lv12: [[4.4, 2.904, 0.7036]] },
  ],
  [
    'AstraYao',
    'SpecialAttackWindchimesOaths',
    'one and four Tremolos (1311006 * 4)',
    {
      lv1: [
        [0.55, 0.484, 0.1759],
        [2.2, 1.936, 0.7036],
      ],
      lv12: [
        [1.1, 0.726, 0.1759],
        [4.4, 2.904, 0.7036],
      ],
    },
  ],
  [
    'AstraYao',
    'Chord',
    'one Tremolo and three Tone Clusters (1311009 * 3)',
    {
      lv1: [
        [0.46, 0, 0.2977],
        [0.72, 0, 0.3096],
      ],
      lv12: [
        [0.922, 0, 0.2977],
        [1.446, 0, 0.3096],
      ],
    },
  ],
  [
    'Billy',
    'BasicAttackFullFirepower',
    'Crouching Fire and Rolling Shot (1081004) and the Finishing Shot apart',
    {
      // Core Passive: +50% DMG on the shots fired from Crouching Shot
      lv1: [
        [0.68, 0.544, 0.5439],
        [0.076, 0.061, 0.0604],
        [0.618 * 1.5, 0.547, 0.2903],
        [0.127 * 1.5, 0.089, 0.0889],
        [0.618 * 1.5, 0.547, 0.2903],
        [0.495, 0.552, 0.8079],
      ],
      lv12: [
        [1.362, 0.819, 0.5439],
        [0.153, 0.094, 0.0604],
        [1.245 * 1.5, 0.822, 0.2903],
        [0.259 * 1.5, 0.144, 0.0889],
        [1.245 * 1.5, 0.822, 0.2903],
        [0.99, 0.838, 0.8079],
      ],
    },
  ],
  [
    'Cissia',
    'EXSpecialAttackVenomousBite',
    'the full bite (1521008 * 3 + 1521009) and one Additional Strike',
    {
      lv1: [
        [6.68, 3.61, 5.4584],
        [2.004, 1.083, 1.6375],
      ],
      lv12: [
        [13.39, 5.447, 5.4584],
        [4.017, 1.633, 1.6375],
      ],
    },
  ],
  [
    'Corin',
    'DodgeCounterNope',
    'the slash and the extended slash (1061015 + 1061016)',
    {
      // Core Passive: +37.5% DMG on the extended slash only
      lv1: [[1.356 + 1.356 * 1.375, 1.318, 1.3162]],
      lv12: [[2.72 + 2.72 * 1.375, 1.978, 1.3162]],
    },
  ],
  [
    'Corin',
    'QuickAssistEmergencyMeasures',
    'the slash and the extended slash (1061019 + 1061020)',
    {
      // Core Passive: +37.5% DMG on the extended slash only
      lv1: [[1.317 + 0.833 * 1.375, 2.15, 2.1492]],
      lv12: [[2.637 + 1.669 * 1.375, 3.228, 2.1492]],
    },
  ],
  [
    'Ellen',
    'BasicAttackIcyBlade',
    'Small, Medium (1191027 * 3 + 1191028 * 3) and Large enemies (* 6)',
    {
      lv1: [
        [1.812, 0.774, 0.7014],
        [2.202, 0.942, 0.8517],
        [2.592, 1.11, 1.002],
      ],
      lv12: [
        [3.627, 1.17, 0.7014],
        [4.413, 1.437, 0.8517],
        [5.199, 1.704, 1.002],
      ],
    },
  ],
  [
    'Grace',
    'EXSpecialAttackSuperchargedObstructionRemoval',
    'both grenades (1181006 * 2)',
    { lv1: [[3.338, 2.684, 2.8668]], lv12: [[6.682, 4.026, 2.8668]] },
  ],
  [
    'Grace',
    'SpecialAttackObstructionRemovalCycle',
    'one of 29 throws (1181018 / 29)',
    {
      lv1: [[0.194276, 0.176828, 0.16839]],
      lv12: [[0.388862, 0.265586, 0.16839]],
      potential: 1,
    },
  ],
  [
    'Kafka',
    'EXSpecialAttackNocturneHuntRecitative',
    'a round and the full Final Round (1651008 + 1651019)',
    {
      lv1: [
        [4.19, 1.799, 0.9713],
        [5.619, 2.657, 1.5119],
      ],
      lv12: [
        [8.381, 2.701, 0.9713],
        [11.24, 3.988, 1.5119],
      ],
    },
  ],
  [
    'Kafka',
    'EXSpecialAttackNocturneHuntAria',
    'a round and the full Final Round (1651009 + 1651020)',
    {
      lv1: [
        [2.381, 1.871, 1.792],
        [3.775, 2.966, 2.6537],
      ],
      lv12: [
        [4.768, 2.817, 1.792],
        [7.559, 4.462, 2.6537],
      ],
    },
  ],
  [
    'Piper',
    'EXSpecialAttackEngineSpin',
    'one spin (1281010 / 2)',
    { lv1: [[0.9355, 0.548, 0.80625]], lv12: [[1.876, 0.823, 0.80625]] },
  ],
  [
    'Soukaku',
    'EXSpecialAttackFanningMosquitoes',
    'one attack (1131011 / 2) and the Wind Current',
    {
      lv1: [
        [1.312, 1.129, 1.22035],
        [1.021, 0.879, 0.9491],
      ],
      lv12: [
        [2.6265, 1.6955, 1.22035],
        [2.044, 1.319, 0.9491],
      ],
    },
  ],
  [
    'Soukaku',
    'AssistFollowUpSweepingStrike',
    'both strikes (1131024 + 1131026)',
    { lv1: [[3.772, 3.304, 3.5367]], lv12: [[7.545, 4.976, 3.5367]] },
  ],
  [
    'Trigger',
    'BasicAttackHarmonizingShot',
    'two shots (1361008 * 2)',
    { lv1: [[0.958, 0.718, 0.2172]], lv12: [[1.926, 1.092, 0.2172]] },
  ],
  [
    'Trigger',
    'BasicAttackHarmonizingShotTartarus',
    'three shots (1361020 * 3) and the Finishing Move',
    {
      lv1: [
        [0.678, 0.51, 0.6147],
        [0.452, 0.34, 0.4098],
      ],
      lv12: [
        [1.371, 0.774, 0.6147],
        [0.914, 0.516, 0.4098],
      ],
    },
  ],
  [
    'Lycaon',
    'SpecialAttackTimeToHunt',
    'the uncharged (1141012 + 1141013) and charged totals (1141012 + 1141014)',
    {
      lv1: [
        [0.771, 0.771, 0.4749],
        [1.331, 1.331, 0.7416],
      ],
      lv12: [
        [1.552, 1.167, 0.4749],
        [2.673, 2.013, 0.7416],
      ],
    },
  ],
  [
    'Lycaon',
    'EXSpecialAttackThrillOfTheHunt',
    'the uncharged (1141015 + 1141016) and charged totals (1141015 + 1141017)',
    {
      lv1: [
        [5.343, 4.504, 4.2618],
        [7.895, 6.644, 6.2924],
      ],
      lv12: [
        [10.7, 6.77, 4.2618],
        [15.804, 9.977, 6.2924],
      ],
    },
  ],
  [
    'Miyabi',
    'EXSpecialAttackHisetsu',
    'Slash (1091009 + 1091010) and Follow-Up (1091011 + 1091012)',
    {
      lv1: [
        [3.934, 3.217, 4.0827],
        [4.832, 4.05, 4.8702],
      ],
      lv12: [
        [7.883, 4.834, 4.0827],
        [9.672, 6.085, 4.8702],
      ],
    },
  ],
  [
    'NangongYu',
    'BasicAttackAdorableExplosiveImpact',
    'both parts of the coordinated 3rd-Hit (1511006 + 1511018)',
    {
      lv1: [
        [1.04, 0.44, 0.4],
        [3.044, 2.108, 1.9163],
        [5.108, 4.108, 3.7336],
        [5.875, 4.314, 3.7336],
      ],
      lv12: [
        [2.085, 0.66, 0.4],
        [6.091, 3.164, 1.9163],
        [10.223, 6.165, 3.7336],
        [11.76, 6.481, 3.7336],
      ],
    },
  ],
  [
    'Nicole',
    'EXSpecialAttackStuffedSugarcoatedBullet',
    'the charge, Bombard (1031104 + 1031105) and the Energy Field',
    {
      lv1: [
        [2.15, 1.798, 1.9735],
        [2.15, 1.798, 1.9734],
        [3.87, 3.236, 3.9471],
      ],
      lv12: [
        [4.306, 2.7, 1.9735],
        [4.306, 2.7, 1.9734],
        [7.742, 4.864, 3.9471],
      ],
    },
  ],
  [
    'Qingyi',
    'EXSpecialAttackMoonlitBegonia',
    'all three parts (1251011 + 1251021 + 1251022)',
    { lv1: [[6.028, 4.443, 4.986]], lv12: [[12.067, 6.676, 4.986]] },
  ],
  [
    'Sunna',
    'EXSpecialAttackBubblegumBarrage',
    'the full attack (1491007 + 1491018) and the quick chain (1491007)',
    {
      lv1: [
        [9.133, 6.138, 2.1683],
        [7.941, 4.946, 1.7102],
      ],
      lv12: [
        [18.274, 9.218, 2.1683],
        [15.883, 7.421, 1.7102],
      ],
    },
  ],
  [
    'Sunna',
    'EXSpecialAttackSpecialPhotographyTechnique',
    'the attack and its coordinated total (1491008 + 1491019)',
    {
      lv1: [
        [8.281, 6.023, 2.1716],
        [9.524, 6.927, 2.1716],
      ],
      lv12: [
        [16.564, 9.037, 2.1716],
        [19.05, 10.403, 2.1716],
      ],
    },
  ],
  [
    'YeShunguang',
    'EXSpecialAttackEnlightenedMindSoaringLight',
    'one Sword Force (1431018 / 6) and all six',
    {
      lv1: [
        [1.763333, 0.180333, 0.327767],
        [10.58, 1.082, 1.9666],
      ],
      lv12: [
        [3.527, 0.272, 0.327767],
        [21.162, 1.632, 1.9666],
      ],
      // Core Passive, and Veil Vulnerability at the enemy's 150% Stun DMG
      dmgBonus: 1.25 * 1.5,
    },
  ],
  [
    'YeShunguang',
    'BasicAttackCloudstreamSwordWill',
    'one of seven blades (1431004 / 7)',
    {
      lv1: [[0.166714, 0.052429, 0]],
      lv12: [[0.334857, 0.079143, 0]], // Core Passive
      dmgBonus: 1.25,
    },
  ],
  [
    'Zhao',
    'UltimateBunnyBarrage',
    'both parts (1341014 + 1341023)',
    { lv1: [[21.873, 2.017, 1.8336]], lv12: [[43.752, 3.04, 1.8336]] },
  ],
  [
    'Hugo',
    'EXSpecialAttackSoulHunterPunishment',
    'both parts (1291009 + 1291010)',
    {
      lv1: [[3.732, 4.552, 4.5097]],
      lv12: [[7.472, 6.84, 4.5097]], // Core Passive on an enemy that is not Stunned
      dazeBonus: 1.2,
    },
  ],
])('%s %s lists %s', (key, ability, _, expected) => {
  const { dmgBonus = 1, dazeBonus = 1, potential = 0 } = expected
  for (const [level, rows] of [
    [1, expected.lv1],
    [12, expected.lv12],
  ] as const) {
    const hits = multipliers(key, ability, level, potential)
    expect(hits.length, `Lv. ${level}`).toBe(rows.length)
    rows.forEach(([dmg, daze, buildup], i) => {
      expect(hits[i]['standardDmg']).toBeCloseTo(dmg * dmgBonus, 4)
      expect(hits[i]['dazeBuildup']).toBeCloseTo(daze * dazeBonus, 4)
      expect(hits[i]['anomBuildup']).toBeCloseTo(buildup, 4)
    })
  }
})

// ZZZ 3.4 HakushinData c89ce79, character/1431.json: Core Passive and Mindscape 2
// cover the whole EX Special Attack, so six Sword Force deal six times one.
it.each([0, 2, 4])(
  'buffs one and six Sword Force of Soaring Light alike at M%i',
  (mindscape) => {
    const key = 'YeShunguang'
    const { formula } = squad([{ key, mindscape }])
    const hit = (index: 0 | 1) =>
      formula(
        key,
        `EXSpecialAttackEnlightenedMindSoaringLight_${index}:standardDmg`
      )
    expect(hit(1) / hit(0)).toBeCloseTo(6)
  }
)

// 3.4 HakushinData c89ce79, character/1191.json:2308: from Potential Lv. 1, the
// Core Passive gives every Icy Blade hit +100% CRIT DMG on top of the base 50%.
it.each([0, 1, 2])('gives Icy Blade row %i the Core CRIT DMG', (index) => {
  const key = 'Ellen'
  const hit = (critMode: 'crit' | 'nonCrit') =>
    squad([{ key, potential: 1 }], [], critMode).formula(
      key,
      `BasicAttackIcyBlade_${index}:standardDmg` as 'BasicAttackIcyBlade_0:standardDmg'
    )
  expect(hit('crit') / hit('nonCrit')).toBeCloseTo(2.5)
})

// 3.4 HakushinData c89ce79, character/1311.json: Mindscape 6 raises Tremolo and
// Tone Clusters to 200% of their DMG Multiplier, and their CRIT Rate from 5% to
// 85%.
it.each([
  ['BasicAttackInterlude', 5],
  ['BasicAttackChorus', 1],
  ['BasicAttackFinale', 1],
  ['SpecialAttackWindchimesOaths', 2],
  ['Chord', 2],
])('gives Mindscape 6 to every row of %s', (ability, rows) => {
  const key = 'AstraYao'
  const hits = (mindscape: number, critMode: 'avg' | 'crit' | 'nonCrit') => {
    const conds = { idyllic_cadenza: 1 }
    const { formula } = squad([{ key, mindscape, conds }], [], critMode)
    return Array.from({ length: rows }, (_, i) =>
      formula(key, `${ability}_${i}:standardDmg` as 'Chord_0:standardDmg')
    )
  }
  const m5 = hits(5, 'nonCrit')
  const m6 = hits(6, 'nonCrit')
  const avg = hits(6, 'avg')
  const crit = hits(6, 'crit')
  for (const i of m6.keys()) {
    expect(m6[i] / m5[i]).toBeCloseTo(2)
    expect((avg[i] - m6[i]) / (crit[i] - m6[i])).toBeCloseTo(0.85)
  }
})

// Zhao's 5th-Hit is 1341005 + 1341006. 3.4 HakushinData c89ce79,
// character/1341.json: Daze 234.5% + 58.6%, growing by 10.7% + 2.7%, and DMG
// 309.1% + 77.3%, growing by 28.1% + 7.1%.
it.each([
  { level: 1, daze: [2.345, 0.586], dmg: [3.091, 0.773] },
  { level: 12, daze: [3.522, 0.883], dmg: [6.182, 1.554] },
])(
  'weights a buff on one part of a combined row at Lv. $level',
  ({ level, daze, dmg }) => {
    const key = 'Zhao'
    const row = zhao.basic.BasicAttackGlacialJudgment[4]
    const hit = (stats: SquadMember['stats'] = []) => {
      const { formula } = squad(
        [{ key, skills: { basic: level }, stats }],
        [],
        'crit'
      )
      return {
        dmg: formula(key, 'BasicAttackGlacialJudgment_4:standardDmg'),
        daze: formula(key, 'BasicAttackGlacialJudgment_4:dazeBuildup'),
      }
    }
    const base = hit()
    // 12% on the first part and 22% on the second, as if each hit apart
    const dazed = hit([
      ownBuff.combat.dazeInc_.add(
        sum(
          prod(0.12, partShare(row, 0, 'daze', 'basic')),
          prod(0.22, partShare(row, 1, 'daze', 'basic'))
        )
      ),
    ])
    expect(dazed.daze / base.daze).toBeCloseTo(
      (1.12 * daze[0] + 1.22 * daze[1]) / (daze[0] + daze[1])
    )
    // CRIT DMG starts at 50%, so 30% more turns a CRIT of 1.5 into 1.8.
    const critDmg = hit([
      ownBuff.combat.crit_dmg_.add(
        prod(0.3, partShare(row, 1, 'dmg', 'basic'))
      ),
    ])
    expect(critDmg.dmg / base.dmg).toBeCloseTo(
      (1.5 * dmg[0] + 1.8 * dmg[1]) / (1.5 * (dmg[0] + dmg[1])),
      5
    )
  }
)

it('rejects a part of a row that is a single skill', () => {
  const [row] = zhao.basic.BasicAttackGlacialJudgment
  expect(() => partShare(row, 0, 'dmg', 'basic')).toThrow('no part 0')
})

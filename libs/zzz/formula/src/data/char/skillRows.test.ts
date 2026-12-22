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
function multipliers(key: CharacterKey, ability: string, level: number) {
  const skills = Object.fromEntries(
    ['basic', 'dodge', 'special', 'assist', 'chain'].map((s) => [s, level])
  )
  const build = solo({ key, skills })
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
    },
  ]
>([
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
  const { dmgBonus = 1, dazeBonus = 1 } = expected
  for (const [level, rows] of [
    [1, expected.lv1],
    [12, expected.lv12],
  ] as const) {
    const hits = multipliers(key, ability, level)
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

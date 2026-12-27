import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { squad } from './testSquad'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653,1679.
// Soldier11.json, Core 0. Normalize ATK to 1,000 and add 10 flat DMG
// per hit. Lv60 and the squad fixture give 794/(794+953) DEF and 10% Fire RES.
const key = 'Soldier11'
const baseAtk = squad([{ key, core: 0 }]).final(key, 'atk')
it.each([
  [0, 1, 1530],
  [0, 2, 3530],
  [6, 1, 3030],
  [6, 2, 5030],
])(
  'scores one full Attack Cat’s Gaze outside a Veil at Sunna Core %i M%i',
  (core, mindscape, base) => {
    const { calc } = squad([
      {
        key,
        core: 0,
        stats: [
          ownBuff.combat.atk.add(1000 - baseAtk),
          ownBuff.combat.flat_dmg.add(10),
        ],
      },
      { key: 'Sunna', core, mindscape },
    ])
    expect(listedTargetValue(calc, key, 'catsGaze')).toBeCloseTo(
      base * (794 / 1747) * 0.9 * 1.025
    )
  }
)

// HakushinData c89ce79 character/1491.json:1569–1653,1679. Piper.json.
// 1,000 combat ATK, 10 flat DMG per hit and 50% ordinary CRIT DMG.
it.each([
  [0, 1, 2430, 2.3],
  [0, 2, 5430, 2.3],
  [1, 2, 5830, 2.4],
  [2, 2, 6230, 2.5],
  [3, 2, 6630, 2.7],
  [4, 2, 7030, 2.8],
  [5, 2, 7430, 2.9],
  [6, 1, 4830, 3],
  [6, 2, 7830, 3],
])(
  'guarantees all three Anomaly hits even in nonCrit mode at Core %i M%i',
  (core, mindscape, base, crit) => {
    const { calc } = squad(
      [
        {
          key: 'Piper',
          level: 1,
          promotion: 0,
          core: 0,
          stats: [ownBuff.combat.atk.add(891), ownBuff.combat.flat_dmg.add(10)],
        },
        { key: 'Sunna', core, mindscape },
      ],
      [],
      'nonCrit'
    )
    expect(listedTargetValue(calc, 'Piper', 'catsGaze')).toBeCloseTo(
      base * crit * (50 / 1003)
    )
  }
)

// 3.4 Soldier11.json and Ellen.json. Only Warmup Sparks should take
// the synthetic Basic Attack bonus (34.4% at Lv1, Soldier11.json).
it('keeps Fire and Ice triggers separate and leaves ordinary skill hits alone', () => {
  const levelOne = { level: 1, promotion: 0, core: 0 } as const
  const build = (mindscape: number, atk = 0) =>
    squad([
      {
        key,
        ...levelOne,
        skills: { basic: 1 },
        stats: [
          ownBuff.combat.atk.add(atk),
          ownBuff.combat.dmg_.fire.add(0.25),
          ...ownBuff.combat.dmg_.addWithDmgType('basic', 0.4),
        ],
      },
      { key: 'Sunna', mindscape },
      {
        key: 'Ellen',
        ...levelOne,
        stats: [
          ownBuff.combat.dmg_.ice.add(0.5),
          ownBuff.combat.crit_.add(0.45),
        ],
      },
    ])
  const def = 50 / (50 + 953)
  const m1 = build(1)
  const m2 = build(2)
  const buffed = build(2, 100)
  expect(listedTargetValue(m2.calc, key, 'catsGaze')).toBeCloseTo(
    128 * 5 * 1.25 * 0.9 * 1.025 * def
  )
  expect(listedTargetValue(buffed.calc, key, 'catsGaze')).toBeCloseTo(
    228 * 5 * 1.25 * 0.9 * 1.025 * def
  )
  for (const { calc } of [m2, buffed])
    expect(listedTargetValue(calc, 'Ellen', 'catsGaze')).toBeCloseTo(
      135 * 5 * 1.5 * 1.25 * def
    )
  for (const { formula } of [m1, m2])
    expect(formula(key, 'BasicAttackWarmupSparks_0:standardDmg')).toBeCloseTo(
      128 * 0.344 * 1.4 * 1.025 * def
    )
})

// Lv1, Core 0, Basic Lv1: Soldier11.json and Piper.json. Start Piper
// at 25% CRIT Rate and 100% CRIT DMG, then vary one combat stat at a time.
const levelOne = { level: 1, promotion: 0, core: 0, skills: { basic: 1 } }
const moreAtk = ownBuff.combat.atk.add(40)
const moreRate = ownBuff.combat.crit_.add(0.2)
const moreCritDmg = ownBuff.combat.crit_dmg_.add(0.5)
it.each([
  // Bonuses by agent, Soldier 11 ATK and average CRIT factor, Piper ATK and
  // average CRIT factor, Piper's guaranteed Cat’s Gaze CRIT factor.
  ['baseline', [], [], 128, 1.025, 109, 1.25, 3.5],
  ['Soldier11 ATK', [moreAtk], [], 168, 1.025, 109, 1.25, 3.5],
  ['Soldier11 CRIT Rate', [moreRate], [], 128, 1.125, 109, 1.25, 3.5],
  ['Soldier11 CRIT DMG', [moreCritDmg], [], 128, 1.05, 109, 1.25, 3.5],
  ['Piper ATK', [], [moreAtk], 128, 1.025, 149, 1.25, 3.5],
  ['Piper CRIT Rate', [], [moreRate], 128, 1.025, 109, 1.45, 3.5],
  ['Piper CRIT DMG', [], [moreCritDmg], 128, 1.025, 109, 1.375, 4],
] as const)(
  'keeps both triggers and ordinary attacks independent (%s)',
  (_, soldierStats, piperStats, atk, crit, piperAtk, piperCrit, gazeCrit) => {
    const { calc, formula } = squad([
      { key, ...levelOne, stats: [...soldierStats] },
      { key: 'Sunna', mindscape: 2 },
      {
        key: 'Piper',
        ...levelOne,
        stats: [
          ...piperStats,
          moreRate,
          moreCritDmg,
          ownBuff.combat.dmg_.physical.add(0.25),
        ],
      },
    ])
    const def = 50 / 1003
    expect(listedTargetValue(calc, key, 'catsGaze')).toBeCloseTo(
      atk * 5 * crit * 0.9 * def
    )
    expect(listedTargetValue(calc, 'Piper', 'catsGaze')).toBeCloseTo(
      piperAtk * 7.8 * gazeCrit * 1.25 * def
    )
    expect(formula(key, 'BasicAttackWarmupSparks_0:standardDmg')).toBeCloseTo(
      atk * 0.344 * crit * def
    )
    expect(
      formula('Piper', 'BasicAttackLoadUpAndRollOut_0:standardDmg')
    ).toBeCloseTo(piperAtk * 0.59 * piperCrit * 1.25 * def)
  }
)

// HakushinData c89ce79 character/1491.json:706,1653,1679. Only combat
// ATK changes with the Veil. The multipliers depend on Mindscape alone.
it.each([
  // M, Delusion Reprise, other Veil, each ATK, each full multiplier
  [1, 0, 0, 128, 109, 3, 4.8],
  [1, 0, 1, 128, 109, 3, 4.8],
  [1, 1, 0, 178, 159, 3, 4.8],
  [2, 0, 0, 128, 109, 5, 7.8],
  [2, 0, 1, 140.8, 119.9, 5, 7.8],
  [2, 1, 0, 190.8, 169.9, 5, 7.8],
])(
  'keeps both multipliers independent of Veils at M%i (Delusion Reprise %i, other %i)',
  (mindscape, etherVeil, otherEtherVeil, atk, piperAtk, attack, anomaly) => {
    const { calc, final } = squad([
      { key, ...levelOne },
      { key: 'Sunna', mindscape, conds: { etherVeil, otherEtherVeil } },
      { key: 'Piper', ...levelOne },
    ])
    expect(final(key, 'atk')).toBeCloseTo(atk)
    expect(final('Piper', 'atk')).toBeCloseTo(piperAtk)
    expect(listedTargetValue(calc, key, 'catsGaze')).toBeCloseTo(
      atk * attack * 1.025 * 0.9 * (50 / 1003)
    )
    expect(listedTargetValue(calc, 'Piper', 'catsGaze')).toBeCloseTo(
      piperAtk * anomaly * 3 * (50 / 1003)
    )
  }
)

// 3.4 Remielle.json, Soldier11.json and Sunna.json. Attribute Flux:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/TextMap/TextMap_ENTemplateTb.json#L123010
it('resolves Remielle’s Cat’s Gaze against the next agent’s attribute, including wraparound', () => {
  const remielle = {
    key: 'Remielle' as const,
    level: 1,
    core: 0,
    promotion: 0,
    stats: [
      ownBuff.combat.dmg_.physical.add(0.25),
      ownBuff.combat.dmg_.fire.add(0.5),
    ],
  }
  const sunna = { key: 'Sunna', mindscape: 2 } as const
  const physical = squad([remielle, sunna, { key }])
  const fire = squad([{ key }, sunna, remielle])
  const trigger = 124 * 7.8 * 3 * (50 / 1003)
  expect(listedTargetValue(physical.calc, 'Remielle', 'catsGaze')).toBeCloseTo(
    trigger * 1.25
  )
  expect(listedTargetValue(fire.calc, 'Remielle', 'catsGaze')).toBeCloseTo(
    trigger * 1.5 * 0.9
  )
})

// HakushinData c89ce79 character/1491.json:1703. M5 and M6 both have
// Basic Lv5 (Sunna.json, Lv1 + four growth steps = 59.4%).
it.each([
  [5, 1, 3499, 0],
  [6, 0, 3499, 0],
  [6, 1, 3499, 1.0497],
  [6, 1, 3500, 1.05],
  [6, 1, 3501, 1.05],
])(
  'at M%i with Focused Creation! %i and %i initial ATK, only initial ATK raises Sunna’s forced CRIT DMG',
  (mindscape, focusedCreation, atk, bonus) => {
    for (const combat of [0, 200]) {
      const { final, formula } = squad(
        [
          {
            key: 'Sunna',
            ...levelOne,
            mindscape,
            conds: { focusedCreation },
            stats: [
              ownBuff.initial.atk.add(atk - 108),
              ownBuff.combat.atk.add(combat),
            ],
          },
        ],
        [],
        'nonCrit'
      )
      expect(final('Sunna', 'crit_dmg_')).toBeCloseTo(0.5 + bonus, 6)
      expect(
        formula('Sunna', 'BasicAttackMischiefMeteorHammer_0:standardDmg')
      ).toBeCloseTo(
        (atk + combat) * 0.594 * (bonus ? 1.5 + bonus : 1) * (50 / 1003)
      )
    }
  }
)

// HakushinData c89ce79 character/1491.json:1653,1679,1691,1703. M4 already
// grants 18% DMG. At 2,000 initial ATK Sunna gains 60% personal CRIT DMG.
it.each([
  ['avg', 1.025],
  ['nonCrit', 1],
  ['crit', 1.5],
] as const)(
  'adds Focused Creation! to all three Cat’s Gaze triggers only (%s)',
  (mode, crit) => {
    const sunnaAtk = squad([{ key: 'Sunna' }]).initial('Sunna', 'atk')
    const build = (mindscape: number, focusedCreation: number) =>
      squad(
        [
          { key, ...levelOne },
          {
            key: 'Sunna',
            mindscape,
            conds: { afterUltimate: 1, focusedCreation },
            stats: [
              ownBuff.initial.atk.add(2000 - sunnaAtk),
              ownBuff.combat.atk.add(100),
            ],
          },
          { key: 'Piper', ...levelOne },
        ],
        [],
        mode
      )
    const off = build(6, 0)
    const locked = build(5, 1)
    const active = build(6, 1)
    for (const { calc, formula } of [off, locked, active]) {
      const dmg = calc === active.calc ? 1.68 : 1.18
      expect(listedTargetValue(calc, key, 'catsGaze')).toBeCloseTo(
        128 * 5 * crit * 0.9 * dmg * (50 / 1003)
      )
      expect(listedTargetValue(calc, 'Piper', 'catsGaze')).toBeCloseTo(
        109 * 7.8 * 3 * dmg * (50 / 1003)
      )
      expect(formula(key, 'BasicAttackWarmupSparks_0:standardDmg')).toBeCloseTo(
        128 * 0.344 * crit * 1.18 * (50 / 1003)
      )
      expect(
        formula('Piper', 'BasicAttackLoadUpAndRollOut_0:standardDmg')
      ).toBeCloseTo(109 * 0.59 * crit * 1.18 * (50 / 1003))
    }
    for (const { calc } of [off, locked]) {
      const view = calc.withTag({ src: 'Sunna', dst: 'Sunna' })
      expect(
        view.listFormulas(own.listing.formulas).map(({ tag }) => tag.name)
      ).not.toContain('catsGaze')
    }
    expect(listedTargetValue(active.calc, 'Sunna', 'catsGaze')).toBeCloseTo(
      2100 * 5 * 2.1 * 1.68 * (794 / 1747)
    )
  }
)

// HakushinData c89ce79 character/1491.json:292–293,1685: 43.4% at Lv. 1 and
// 4 points per level. M3 adds two levels.
it.each([
  [2, 43.4],
  [3, 51.4],
])('raises Mischief Meteor Hammer’s level at M%i', (mindscape, percent) => {
  const { formula } = squad(
    [{ key: 'Sunna', ...levelOne, mindscape }],
    [],
    'nonCrit'
  )
  expect(
    formula('Sunna', 'BasicAttackMischiefMeteorHammer_0:standardDmg')
  ).toBeCloseTo(108 * (percent / 100) * (50 / 1003), 6)
})

it('does not offer Cat’s Gaze to Stun or Support agents', () => {
  const { calc } = squad([{ key: 'Anby' }, { key: 'Sunna' }])
  for (const member of ['Anby', 'Sunna'] as const) {
    const view = calc.withTag({ src: member, dst: member })
    expect(
      view.listFormulas(own.listing.formulas).map(({ tag }) => tag.name)
    ).not.toContain('catsGaze')
  }
})

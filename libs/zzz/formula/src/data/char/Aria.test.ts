import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { wengineTagMapNodeEntries } from '../..'
import { conditionalEntries, enemy, own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, squad } from './testSquad'

// 3.4 char_Aria_gen.json:217,232–240 and Aria.json:7–34,80–86. At 151
// Mastery, Aria takes 215.93% of Anby's Shock and averages 50.5% × 25%
// extra damage. Anby.json:7–34 and ZenlessData e394577 BuffTemplateTb
// Electric_System (125%). Synthetic PEN and DEF ignore distinguish owners.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_Talent_02.json#L2-L97
it('keeps M2 on Aria’s direct hits and Abloom while using the contributor’s PEN', () => {
  const attack = (mindscape: number, momentOfDelusion: number) => {
    const { calc, formula } = squad([
      {
        key: 'Aria',
        mindscape,
        conds: {
          momentOfDelusion,
          abloomContributor: Number(getCharacterMeta('Anby').id),
        },
        stats: [ownBuff.combat.pen_.add(0.1), ownBuff.combat.pen.add(50)],
      },
      {
        key: 'Anby',
        stats: [
          ownBuff.combat.pen_.add(0.2),
          ownBuff.combat.pen.add(30),
          ownBuff.combat.defIgn_.add(0.4),
          ownBuff.combat.anom_crit_.add(1),
          ownBuff.combat.anom_crit_dmg_.add(1),
        ],
      },
      // Phoenix triggers Aria's own Anomaly. M2 covers only Aria's trigger.
      { key: 'Phoenix', conds: { basicAbloom: 1 } },
    ])
    return Object.assign(formula, {
      phoenixAbloom: () => listedTargetValue(calc, 'Aria', 'basicAbloomDmg'),
    })
  }
  const base = attack(0, 0)
  const shock = (95 + 59 * 5.423 + 169 + 75) * 1.25 * 0.93 * 2
  for (const [rank, active, remaining] of [
    [1, 1, 1],
    [2, 0, 0.84],
    [2, 1, 0.76],
  ]) {
    const hit = attack(rank, active)
    const directRatio =
      (794 + 953 * 0.9 - 50) / (794 + 953 * remaining * 0.9 - 50)
    for (const name of [
      'standardDmgInst',
      'BasicAttackPerfectPitch_2:standardDmg',
      'BasicAttackPerfectPitch_4:standardDmg',
      'DashAttackSilkySmoothCombo_0:standardDmg',
      'DodgeCounterSlideShiftVariation_0:standardDmg',
      'QuickAssistShatterFantasy_0:standardDmg',
      'AssistFollowUpEncoreSong_0:standardDmg',
      'SpecialAttackFullSugarElectronica_0:standardDmg',
      'EXSpecialAttackFallIntoDelusion_0:standardDmg',
      'ChainAttackDreamCollab_0:standardDmg',
      'Ultimate100Energy_0:standardDmg',
    ]) {
      expect(hit('Aria', name) / base('Aria', name), name).toBeCloseTo(
        directRatio,
        6
      )
    }
    const def = 794 / (794 + 953 * remaining * 0.8 - 30)
    expect(hit('Aria', 'perfectPitchAbloomDmg')).toBeCloseTo(
      shock * 2.1593 * 1.12625 * def,
      6
    )
    for (const [key, name] of [
      ['Anby', 'standardDmgInst'],
      ['Anby', 'anomalyDmgInst'],
      ['Aria', 'anomalyDmgInst'],
      ['Aria', 'disorderDmgInst_ether'],
      ['Aria', 'vortexDmgInst_ether'],
    ] as const) {
      expect(base(key, name), name).toBeGreaterThan(0)
      expect(hit(key, name), name).toBe(base(key, name))
    }
    expect(base.phoenixAbloom()).toBeGreaterThan(0)
    expect(hit.phoenixAbloom()).toBe(base.phoenixAbloom())
  }
})

// 3.4 char_Aria_gen.json:238. Cat's Gaze counts as DMG dealt by the Agent who
// triggers it (HakushinData c89ce79 character/1491.json:1653), and M2 covers
// every direct hit, whatever its type. ATK: Aria.json:7–34.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Aria_Talent_02.json#L61-L96
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Summer_UniqueSkill.json#L37-L54
it('ignores DEF with M2 on the Cat’s Gaze that Aria triggers', () => {
  const catsGaze = (mindscape: number, momentOfDelusion = 0) =>
    listedTargetValue(
      squad([
        { key: 'Aria', mindscape, conds: { momentOfDelusion } },
        { key: 'Sunna' },
      ]).calc,
      'Aria',
      'catsGaze'
    )
  // 480% ATK at Sunna's Core F. The forced CRIT has 50% + 150% CRIT DMG.
  const atk = 124 + 59 * 7.4992 + 222 + 75
  const expected = (remaining: number) =>
    atk * 4.8 * 3 * (794 / (794 + 953 * remaining))
  expect(catsGaze(0)).toBeCloseTo(expected(1), 6)
  expect(catsGaze(1)).toBeCloseTo(expected(1), 6)
  expect(catsGaze(1, 1)).toBeCloseTo(expected(1), 6)
  expect(catsGaze(2)).toBeCloseTo(expected(0.84), 6)
  expect(catsGaze(2, 1)).toBeCloseTo(expected(0.76), 6)
})

// 3.4 char_Aria_gen.json:217,232 and Aria.json:7–34. Core F supplies 151
// initial Mastery. Synthetic offsets reach both sides of the M1 threshold.
// Ether_System is 62.5% ATK (ZenlessData e394577 BuffTemplateTb.json:40–334).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L16095-L16112
it.each([
  // Mindscape, initial Mastery, combat bonus, share, average, forced CRIT
  [0, 151, 0, 4.1525, 1, 1],
  [1, 99, 0, 2.7225, 1.0625, 1.25],
  [1, 100, 0, 2.75, 1.0625, 1.25],
  [1, 101, 0, 2.7775, 1.06375, 1.25],
  [1, 151, 50, 4.1525, 1.12625, 1.25],
  [1, 250, 0, 6.875, 1.25, 1.25],
  [1, 260, 0, 7.15, 1.25, 1.25],
])(
  'scores M%i Perfect Pitch Abloom in all CRIT modes at %i initial and +%i combat Mastery',
  (mindscape, mastery, combat, share, average, crit) => {
    const hit = (mode: CritMode) =>
      squad(
        [
          {
            key: 'Aria',
            mindscape,
            stats: [
              ownBuff.initial.anomMas.add(mastery - 151),
              ownBuff.combat.anomMas.add(combat),
            ],
          },
        ],
        [],
        mode
      ).formula('Aria', 'perfectPitchAbloomDmg')
    const atk = 124 + 59 * 7.4992 + 222 + 75
    const base = atk * 0.625 * 2.06 * 2 * share * (794 / (794 + 953))
    expect(hit('nonCrit')).toBeCloseTo(base, 6)
    expect(hit('crit')).toBeCloseTo(base * crit, 6)
    expect(hit('avg')).toBeCloseTo(base * average, 6)
  }
)

// 3.4 char_Aria_gen.json:217, 151 initial Mastery. Each contributor's
// stats/Data/Characters/<agent>.json:7–34 supplies Lv60 ATK and Core F AP.
// The fixture gives Fire 10% RES. Give Ice 20% to check both Frost groups.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L706-L722
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L300-L369
it.each([
  ['Nicole', 4.1525, 0.625, 93 + 59 * 5.3249 + 167 + 75, 93, 1],
  ['Anby', 2.1593, 1.25, 95 + 59 * 5.423 + 169 + 75, 93, 1],
  ['Soldier11', 5.3907, 0.5, 128 + 59 * 7.7554 + 228 + 75, 93, 0.9],
  // Still reads Burn's 50%, not Genesis Flare's own 500% (#466)
  ['Sunbringer', 5.3907, 0.5, 101 + 59 * 5.8479 + 180, 77, 0.9],
  ['Billy', 0.3775, 7.13, 113 + 59 * 6.7335 + 202 + 75, 91, 1],
  ['Lycaon', 0.5436, 5, 105 + 59 * 6.1287 + 187 + 75, 90, 0.8],
  ['Miyabi', 0.5436, 5, 127 + 59 * 7.6728 + 226 + 75, 238, 0.8],
  ['Velina', 0.2114, 12.5, 126 + 59 * 7.586 + 224 + 75, 165, 1],
] as const)(
  'uses the active Anomaly supplied by %s',
  (key, share, multiplier, atk, ap, res) => {
    const team = squad(
      [
        {
          key: 'Aria',
          conds: { abloomContributor: Number(getCharacterMeta(key).id) },
        },
        { key },
      ],
      [enemy.common.res_.ice.add(0.2)]
    )
    const view = team.calc.withTag({ src: 'Aria', dst: 'Aria' })
    const buff = view
      .listFormulas(own.listing.buffs)
      .find(({ tag }) => tag.name === 'perfectPitchAbloomShare')!
    expect(view.compute(buff).val).toBeCloseTo(share, 8)
    const original =
      ((atk * multiplier * ap) / 100) * 2 * res * (794 / (794 + 953))
    expect(team.formula('Aria', 'perfectPitchAbloomDmg')).toBeCloseTo(
      original * share,
      6
    )
  }
)

// 3.4 char_Phoenix_gen.json:25,172,370 restrict the extra CRIT DMG and
// DEF ignore to Phoenix's own Ablooms. Sear (line 224) affects Anomaly DMG.
it('keeps Sear but excludes Phoenix’s personal Abloom bonuses from Perfect Pitch', () => {
  const hit = (mindscape: number, conds: Record<string, number>) =>
    squad([
      {
        key: 'Aria',
        mindscape: 1,
        conds: { abloomContributor: Number(getCharacterMeta('Aria').id) },
      },
      { key: 'Phoenix', mindscape, conds },
    ]).formula('Aria', 'perfectPitchAbloomDmg')
  const base = hit(0, {})
  expect(hit(0, { sear: 1 })).toBeGreaterThan(base)
  expect(hit(0, { basicAbloom: 1 })).toBe(base)
  expect(hit(0, { ultAbloom: 1 })).toBe(base)
  expect(hit(6, {})).toBe(base)
})

// 3.4 wengine_FrostfallSickle_gen.json:15. Each stack adds 20% Ice DMG.
// The additional 35% at two stacks multiplies only the Abloom its equipper
// deals, and Aria deals this one.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L300-L369
it('uses Miyabi’s Ice DMG for Frost but not her Frostfall Sickle Abloom multiplier', () => {
  const hit = (stacks: number) =>
    squad(
      [
        {
          key: 'Aria',
          conds: { abloomContributor: Number(getCharacterMeta('Miyabi').id) },
        },
        {
          key: 'Miyabi',
          stats: wengineTagMapNodeEntries({
            key: 'FrostfallSickle',
            level: 60,
            phase: 1,
            modification: 5,
          }),
        },
      ],
      [
        conditionalEntries(
          'FrostfallSickle',
          'Miyabi',
          null
        )('specialUsed', stacks),
      ]
    ).formula('Aria', 'perfectPitchAbloomDmg')
  const base = hit(0)
  expect(hit(1) / base).toBeCloseTo(1.2, 6)
  expect(hit(2) / base).toBeCloseTo(1.4, 6)
})

// 3.4 char_Jane_gen.json:225,247. Physical Perfect Pitch uses Strike, so
// Gnawed gives 50% + 50% CRIT DMG and 15% DEF ignore at M2.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L229-L263
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_UniqueSkill.json#L392-L500
it('retains Jane’s Strike CRIT DMG and DEF ignore for physical Perfect Pitch Abloom', () => {
  const hit = (gnawed: number) =>
    squad(
      [
        {
          key: 'Aria',
          conds: { abloomContributor: Number(getCharacterMeta('Billy').id) },
        },
        { key: 'Billy' },
        { key: 'Jane', mindscape: 2, conds: { gnawed } },
      ],
      [],
      'crit'
    ).formula('Aria', 'perfectPitchAbloomDmg')
  expect(hit(1) / hit(0)).toBeCloseTo((2 * (794 + 953)) / (794 + 953 * 0.85), 6)
})

it('keeps Velina’s Wind Abloom and the direct hit independent of Aria’s selection', () => {
  const select = (abloomContributor: number) =>
    squad(
      [
        { key: 'Aria', conds: { abloomContributor } },
        { key: 'Velina', conds: { windAbloom: 2 } },
      ],
      [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)]
    )
  const self = select(Number(getCharacterMeta('Aria').id))
  const wind = select(Number(getCharacterMeta('Velina').id))
  expect(wind.formula('Aria', 'perfectPitchAbloomDmg')).not.toBe(
    self.formula('Aria', 'perfectPitchAbloomDmg')
  )
  const other = wind.formula('Velina', 'windAbloomDmg')
  expect(other).toBeGreaterThan(0)
  expect(self.formula('Velina', 'windAbloomDmg')).toBe(other)
  expect(wind.formula('Aria', 'BasicAttackPerfectPitch_2:standardDmg')).toBe(
    self.formula('Aria', 'BasicAttackPerfectPitch_2:standardDmg')
  )
})

// 3.4 char_Aria_gen.json:217, Anby.json:7–34 and tooltips_gen.json:87–93.
// Electric_System = 125% ATK. The fixture injects distinct buildup and hit
// modifiers to distinguish the two agents even with identical levels.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L155-L588
it('uses Anby’s Shock buildup and Aria’s Mastery and hit modifiers', () => {
  const hit = ({
    mastery = 0,
    atk = 0,
    ap = 0,
    refringed = 0,
    mode = 'nonCrit' as CritMode,
  } = {}) =>
    squad(
      [
        {
          key: 'Aria',
          conds: { abloomContributor: Number(getCharacterMeta('Anby').id) },
          stats: [
            ownBuff.initial.anomMas.add(mastery),
            ownBuff.combat.defIgn_.add(0.1),
            ownBuff.combat.resIgn_.electric.add(0.05),
            ownBuff.combat.buff_.add(0.15),
            ownBuff.combat.pen.add(50),
            ownBuff.combat.anomEffect_.add(0.5),
            ownBuff.combat.anom_crit_.add(0.5),
            ownBuff.combat.anom_crit_dmg_.add(0.4),
          ],
        },
        {
          key: 'Anby',
          stats: [
            ownBuff.combat.atk.add(atk),
            ownBuff.combat.anomProf.add(ap),
            ownBuff.combat.pen_.add(0.2),
            ownBuff.combat.pen.add(30),
            ownBuff.combat.dmg_.electric.add(0.3),
            ownBuff.combat.common_dmg_.add(0.1),
            ownBuff.combat.defIgn_.add(0.4),
            ownBuff.combat.anom_crit_.add(1),
            ownBuff.combat.anom_crit_dmg_.add(1),
          ],
        },
        { key: 'Remielle', conds: { refringed } },
      ],
      [enemy.common.res_.electric.add(0.25)],
      mode
    ).formula('Aria', 'perfectPitchAbloomDmg')
  // Invitation to Bloom, char_Remielle_gen.json:277–278, Remielle.json:7–34.
  const invitation = (124 + 59 * 6.8214 + 222 + 75) * 0.12
  const atk = 95 + 59 * 5.423 + 169 + 75 + invitation
  const def = 794 / (794 + 953 * 0.9 * 0.8 - 30)
  const shock = atk * 1.25 * 0.93 * 2 * 1.4 * def * 0.8 * 1.15
  expect(hit()).toBeCloseTo(shock * 2.1593, 6)
  expect(hit({ mastery: 3 })).toBeCloseTo(shock * 2.2022, 6)
  expect(hit({ atk: 100 })).toBeCloseTo((shock * 2.1593 * (atk + 100)) / atk, 6)
  expect(hit({ ap: 7 })).toBeCloseTo((shock * 2.1593) / 0.93, 6)
  expect(hit({ mode: 'avg' })).toBeCloseTo(shock * 2.1593 * 1.2, 6)
  expect(hit({ mode: 'crit' })).toBeCloseTo(shock * 2.1593 * 1.4, 6)
  // char_Remielle_gen.json:266–278. Two Anomaly agents as in the self case.
  expect(hit({ refringed: 1 })).toBeCloseTo(shock * 2.1593 * 1.034, 6)
})

// OverrideAttackerBySelf does not establish both level terms, so unequal
// levels stay withheld until a capture settles them (#466).
it('withholds invalid saved scores without hiding Aria’s direct hit', () => {
  const score = (abloomContributor: number, level = 60) => {
    const team = squad([
      { key: 'Aria', conds: { abloomContributor } },
      { key: 'Promeia', level },
    ])
    expect(
      team.formula('Aria', 'BasicAttackPerfectPitch_2:standardDmg')
    ).toBeGreaterThan(0)
    const view = team.calc.withTag({ src: 'Aria', dst: 'Aria' })
    const damage = team.formula('Aria', 'perfectPitchAbloomDmg')
    if (abloomContributor === Number(getCharacterMeta('Promeia').id)) {
      // Aria's Ice share is still known even when final damage is not.
      const share = view
        .listFormulas(own.listing.buffs)
        .find(({ tag }) => tag.name === 'perfectPitchAbloomShare')!
      expect(view.compute(share).val).toBeCloseTo(0.5436, 8)
    }
    expect(
      view
        .listFormulas(own.listing.formulas)
        .some(({ tag }) => tag.name === 'perfectPitchAbloomDmg')
    ).toBe(damage > 0)
    return damage
  }
  const mate = Number(getCharacterMeta('Promeia').id)
  const self = Number(getCharacterMeta('Aria').id)
  expect(score(mate)).toBeGreaterThan(0)
  expect(score(mate, 59)).toBe(0)
  expect(score(self, 59)).toBeGreaterThan(0)
  expect(score(0)).toBe(0)
  expect(score(Number(getCharacterMeta('Miyabi').id))).toBe(0)
})

// 3.4 tooltips_gen.json:87–93,136–137 and char_Remielle_gen.json:266–278.
// Lumiflux leaves Aria as the sole source. Remielle's Core F gives 170 AP
// (stats/Data/Characters/Remielle.json:7–34), hence 3.4% with two Anomaly agents.
it('keeps Aria’s Corruption with Remielle and applies Refringe once', () => {
  const hit = (refringed: number) =>
    squad([{ key: 'Aria' }, { key: 'Remielle', conds: { refringed } }]).formula(
      'Aria',
      'perfectPitchAbloomDmg'
    )
  const plain = hit(0)
  expect(plain).toBeGreaterThan(0)
  expect(hit(1)).toBeCloseTo(plain * 1.034, 6)
})

it('withholds only Perfect Pitch Abloom when another agent can supply an Anomaly', () => {
  const { calc } = squad([
    { key: 'Aria' },
    { key: 'Vivian', conds: { abloom: 1 } },
  ])
  for (const key of ['Aria', 'Vivian'] as const) {
    const view = calc.withTag({ src: key, dst: key })
    const targets = view.listFormulas(own.listing.formulas)
    const names = targets.map(({ tag }) => tag.name)
    expect(names).not.toContain('perfectPitchAbloomDmg')
    expect(names).toContain('coreAbloomDmg')
    if (key === 'Aria') expect(names).toContain('BasicAttackPerfectPitch_2')
  }
})

// 3.4 char_Aria_gen.json:192–216 and Aria.json:7–34,228–237.
// Core 0: 115 Mastery × 1.38% per point. Core F: 151 (+3) × 2.75%.
// Stun adds 50% to the share before the fixture's separate 150% Stun DMG.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_UniqueSkill.json#L123-L135
// Ether_System (Corruption) deals 62.5% per tick:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L334
it.each([
  [0, 0, 0, 0, 1.587, 1.61, 0],
  [6, 0, 0, 0, 4.1525, 2.06, 75],
  [6, 3, 0, 0, 4.235, 2.06, 75],
  [6, 3, 25, 0, 4.235, 2.06, 75],
  [6, 3, 25, 1, 6.3525, 2.06, 75],
])(
  'scores one Perfect Pitch Abloom at Core %i, +%i initial, +%i combat Mastery, Stun %i',
  (core, initial, combat, stun, share, ap, coreAtk) => {
    const { calc } = squad(
      [
        {
          key: 'Aria',
          core,
          stats: [
            ownBuff.initial.anomMas.add(initial),
            ownBuff.combat.anomMas.add(combat),
          ],
        },
      ],
      [conditionalEntries('enemy', 'Aria', null)('isStunned', stun)]
    )
    const view = calc.withTag({ src: 'Aria', dst: 'Aria' })
    const targets = view.listFormulas(own.listing.formulas)
    const hits = targets.filter(
      ({ tag }) => tag.name === 'perfectPitchAbloomDmg'
    )
    expect(hits).toHaveLength(1)
    const buff = view
      .listFormulas(own.listing.buffs)
      .find(({ tag }) => tag.name === 'perfectPitchAbloomShare')!
    expect(view.compute(buff).val).toBeCloseTo(share, 8)
    const atk = 124 + 59 * 7.4992 + 222 + coreAtk
    const corruption = atk * 0.625 * ap * 2 * (794 / (794 + 953))
    expect(view.compute(hits[0]).val).toBeCloseTo(
      corruption * share * (stun ? 1.5 : 1),
      6
    )
  }
)

// ZZZ 3.4, stats/Data/Characters/Aria.json (stats, coreStats) and
// dm-localization/assets/locales/en/char_Aria_gen.json:192–216.
// AS_ElementMysteryDeltaFinal, Aria_UniqueSkill overrides 15011101–15011107:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L15926-L16048
it.each([
  [0, 45, 115],
  [1, 52, 127],
  [2, 60, 127],
  [3, 67, 139],
  [4, 75, 139],
  [5, 82, 151],
  [6, 90, 151],
])('adds Innate Stage Presence once at Core %i', (core, bonus, mastery) => {
  const aria = squad([{ key: 'Aria', core }])
  expect(aria.initial('Aria', 'anomMas')).toBe(mastery)
  expect(aria.initial('Aria', 'anomProf')).toBe(116)
  expect(aria.final('Aria', 'anomProf')).toBe(116 + bonus)
})

// 3.4 char_Aria_gen.json:243–260, M3 and M5 each grant two skill levels.
it('raises Perfect Pitch damage and Daze with Mindscapes 3 and 5', () => {
  const attack = (mindscape: number, basic: number) =>
    squad([{ key: 'Aria', mindscape, skills: { basic } }, { key: 'Anby' }])
  const plain = attack(0, 1)
  for (const hit of [
    'BasicAttackPerfectPitch_2:standardDmg',
    'BasicAttackPerfectPitch_2:dazeBuildup',
  ]) {
    const base = plain.formula('Aria', hit)
    expect(base).toBeGreaterThan(0)
    const m3 = attack(3, 1).formula('Aria', hit)
    expect(m3).toBeGreaterThan(attack(2, 1).formula('Aria', hit))
    expect(m3).toBe(attack(2, 3).formula('Aria', hit))
    expect(attack(5, 1).formula('Aria', hit)).toBe(
      attack(2, 5).formula('Aria', hit)
    )
  }
})

// #446. Three members can meet the Additional Ability's count without Aria,
// and this calculator loads every sheet. Yanagi alone leaves the count at 2.
it('extends Corruption only in squads with Aria', () => {
  const damage = (...mates: ('Anby' | 'Aria' | 'Nicole' | 'Yanagi')[]) => {
    const { calc } = squad([
      { key: 'Vivian' },
      ...mates.map((key) => ({ key })),
    ])
    return ['disorderDmgInst_ether', 'vortexDmgInst_ether'].map((name) =>
      listedTargetValue(calc, 'Vivian', name)
    )
  }
  const plain = damage('Yanagi')
  expect(plain[0]).toBeGreaterThan(0)
  expect(plain[1]).toBeGreaterThan(0)
  expect(damage('Yanagi', 'Anby')).toEqual(plain)
  expect(damage('Yanagi', 'Nicole')).toEqual(plain)
  for (const [i, value] of damage('Yanagi', 'Aria').entries())
    expect(value).toBeGreaterThan(plain[i])
})

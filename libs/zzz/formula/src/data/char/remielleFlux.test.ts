import { detach, read } from '@genshin-optimizer/pando/engine'
import {
  type AttributeAnomalyKey,
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import {
  conditionalEntries,
  discTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  type TagMapNodeEntries,
  team,
  toTag,
  validateFormulaRef,
} from '../..'
import { FeatheredFate } from '../../meta'
import { type CritMode, squad } from './testSquad'

const key = 'Remielle'
const direct = [
  'standardDmgInst',
  'BasicAttackLeap_0',
  'SpecialAttackSliverOfLight_0',
] as const

// 3.4 stats/Data/Characters/{Remielle,Jane,Anby}.json. Bonuses and RES are
// synthetic so selecting Lumiflux instead of either teammate gives zero.
function combat(order: CharacterKey[], boosted = true) {
  return squad(
    order.map((member) => ({
      key: member,
      stats:
        member === key && boosted
          ? [
              ownBuff.combat.dmg_.physical.add(0.25),
              ownBuff.combat.dmg_.electric.add(0.5),
            ]
          : [],
    })),
    boosted
      ? [
          enemy.common.res_.physical.add(0.4),
          enemy.common.res_.electric.add(0.2),
          enemy.common.res_.lumiflux.add(1),
        ]
      : [],
    'nonCrit'
  )
}

it('keeps saved direct hits on the next attribute, including last-to-first', () => {
  const base = combat([key, 'Jane', 'Anby'], false)
  const physical = combat(['Anby', key, 'Jane'])
  const electric = combat(['Anby', 'Jane', key])
  for (const name of direct) {
    const ref = { sheet: key, name, dim: 'standardDmg' }
    const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
    expect(saved).toEqual(ref)
    const tag = toTag(saved)!
    const plain = base.formula(
      key,
      name === 'standardDmgInst' ? name : `${name}:standardDmg`
    )
    expect(plain).toBeGreaterThan(0)
    for (const [result, factor] of [
      [physical, 0.75],
      [electric, 1.2],
    ] as const) {
      const view = result.calc.withTag({ src: key, dst: key })
      const hit = view
        .listFormulas(own.listing.formulas)
        .find(({ tag }) => tag.name === name && tag.q === ref.dim)!
      const value = view.compute(hit).val
      expect(value / plain, name).toBeCloseTo(factor, 6)
      const [optimized] = detach(
        [read({ ...tag, src: key })],
        result.calc,
        () => undefined
      )
      expect(result.calc.compute(optimized).val).toBeCloseTo(value, 6)
    }
  }
})

// 3.4 stats/Data/Characters attributes. Synthetic bonus and RES.
it.each([
  ['electric', 'Anby'],
  ['fire', 'Soldier11'],
  ['ice', 'Ellen'],
  ['physical', 'Billy'],
  ['ether', 'Nicole'],
  ['wind', 'Velina'],
] as const)('follows %s from %s in a squad', (attribute, mate) => {
  const damage = (changed: readonly AttributeAnomalyKey[]) => {
    const s = squad(
      [
        {
          key,
          mindscape: 1,
          stats: changed.map((a) => ownBuff.combat.dmg_[a].add(0.25)),
        },
        { key: mate },
      ],
      [
        // `squad` starts from 10% Fire RES
        enemy.common.res_.fire.add(-0.1),
        ...changed.map((a) => enemy.common.res_[a].add(0.3)),
      ],
      'nonCrit'
    )
    return [
      s.formula(key, 'BasicAttackLeap_0:standardDmg'),
      s.formula(key, 'assist_specialLuminize_dmg'),
    ]
  }
  const plain = damage([])
  const [direct, luminize] = damage([attribute])
  expect(direct / plain[0]).toBeCloseTo(1.25 * 0.7, 6)
  // Special Voidflares take no DMG Bonus. M1 ignores 50% RES
  expect(luminize / plain[1]).toBeCloseTo(1.2 / 1.5, 6)
  expect(
    damage(allAttributeAnomalyKeys.filter((other) => other !== attribute))
  ).toEqual(plain)
})

it('lists solo damage and scores a saved target the same', () => {
  const { calc } = combat([key], false)
  const view = calc.withTag({ src: key, dst: key })
  const targets = view.listFormulas(own.listing.formulas)
  for (const name of direct) {
    const listed = targets.filter(
      ({ tag }) => tag.name === name && tag.q === 'standardDmg'
    )
    expect(listed, name).toHaveLength(1)
    const value = view.compute(listed[0]).val
    expect(value, name).toBeGreaterThan(0)
    const tag = toTag({ sheet: key, name, dim: 'standardDmg' })!
    expect(view.compute(read(tag)).val, name).toBeCloseTo(value, 6)
    const [optimized] = detach(
      [read({ ...tag, src: key })],
      calc,
      () => undefined
    )
    expect(calc.compute(optimized).val, name).toBeCloseTo(value, 6)
  }
})

/** Solo Remielle at Basic 12, raised to the captured combat stats */
function solo({
  atk,
  pen,
  def,
  mindscape = 0,
  anomProf,
  stats = [],
  extra = [],
  critMode = 'nonCrit',
}: {
  atk: number
  pen: number
  def: number
  mindscape?: number
  anomProf?: number
  stats?: TagMapNodeEntries
  extra?: TagMapNodeEntries
  critMode?: CritMode
}) {
  const member = (raise: TagMapNodeEntries) =>
    squad(
      [
        {
          key,
          mindscape,
          skills: { basic: 12 },
          stats: [...stats, ...raise],
        },
      ],
      // `squad` starts from 953 DEF
      [enemy.common.def.add(def - 953), ...extra],
      critMode
    )
  const base = member([])
  return member([
    ownBuff.combat.atk.add(atk - base.final(key, 'atk')),
    ownBuff.combat.pen.add(pen - base.final(key, 'pen')),
    ...(anomProf === undefined
      ? []
      : [ownBuff.combat.anomProf.add(anomProf - base.final(key, 'anomProf'))]),
  ])
}

// First taps of Basic Attack: Leap, 3.4 (CNPRODWin3.4.0_R21395382). The 63.1%
// multiplier splits 40% and 60%, and the game rounds each hit up. The tested
// enemies were weak or resistant to five attributes, with no effect.
// https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7891927539
const windDisc = { atk: 4035, pen: 18, wind: 0.1, critDmg: 0.048 }
const noDisc = { atk: 4025, pen: 27, wind: 0, critDmg: 0 }
it.each([
  ['DEF 67.68', 67.68, noDisc, 'nonCrit', [967, 1450]],
  ['DEF 94', 94, noDisc, 'nonCrit', [937, 1406]],
  ['DEF 94, CRIT', 94, noDisc, 'crit', [1406, 2108]],
  ['DEF 67.68 and 10% Wind DMG', 67.68, windDisc, 'nonCrit', [959, 1438]],
  ['DEF 67.68 and 10% Wind DMG, CRIT', 67.68, windDisc, 'crit', [1484, 2226]],
] as const)(
  'matches the captured solo hits at %s',
  (_, def, { atk, pen, wind, critDmg }, critMode, captured) => {
    const total = solo({
      atk,
      pen,
      def,
      critMode,
      stats: [
        ownBuff.initial.dmg_.wind.add(wind),
        ownBuff.initial.crit_dmg_.add(critDmg),
      ],
    }).formula(key, 'BasicAttackLeap_0:standardDmg')
    expect([0.4, 0.6].map((share) => Math.ceil(total * share))).toEqual(
      captured
    )
  }
)

const special = [
  'assist_specialLuminize_dmg',
  'ult_specialLuminize_dmg',
  'basic_rainbowsEnd_specialLuminize_dmg',
  'basic_fleetingGrace_specialLuminize_dmg',
] as const

// One Rainbow's End hit per Special Voidflare, 3.4. The Lost Void mode that
// granted these at M0 scales them by 0.85. The calculator needs M1, so take
// its unrecorded 50% RES ignore back out.
// https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7892306503
it.each([
  [857.52, 243542],
  [730.48, 264203],
])('matches the captured solo Special hit at DEF %f', (def, captured) => {
  const name = 'basic_rainbowsEnd_specialLuminize_dmg'
  const s = solo({ atk: 4745, anomProf: 616, pen: 27, def, mindscape: 1 })
  const perHit = s.formula(key, name) / 3
  expect(Math.ceil((perHit / 1.5) * 0.85)).toBe(captured)
})

it('lists solo Special Voidflare Luminize from M1, ordinary Luminize never', () => {
  const listed = (mindscape: number, conds = {}) =>
    squad([{ key, mindscape, conds }])
      .calc.withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .flatMap(({ tag }) => (tag.q === 'derivedDmg' ? [tag.name] : []))
  expect(listed(0)).toEqual([])
  expect(new Set(listed(1))).toEqual(new Set(special))
  // Storing 0 ordinary Voidflares leaves a full store of Special ones
  const onlySpecial = listed(1, { storedVoidflares: 4 })
  for (const name of special)
    expect(onlySpecial).toContain(name.replace('special', 'fullStore'))
})

it('takes general DMG Bonus but no other attribute’s bonus or RES on solo damage', () => {
  const stats = { atk: 4025, pen: 27, def: 94, mindscape: 1 }
  const hits = [
    'standardDmgInst',
    'BasicAttackLeap_0:standardDmg',
    ...special,
  ] as const
  const damage = (
    setup: Pick<Parameters<typeof solo>[0], 'stats' | 'extra'>
  ) => {
    const s = solo({ ...stats, ...setup })
    return hits.map((name) => s.formula(key, name))
  }
  const plain = damage({})
  for (const value of plain) expect(value).toBeGreaterThan(0)
  for (const attribute of allAttributeAnomalyKeys) {
    expect(
      damage({ stats: [ownBuff.combat.dmg_[attribute].add(0.3)] }),
      `${attribute} DMG Bonus`
    ).toEqual(plain)
    for (const res of [-0.2, 0.2])
      expect(
        damage({ extra: [enemy.common.res_[attribute].add(res)] }),
        `${attribute} RES ${res}`
      ).toEqual(plain)
  }
  // Special Voidflares take their level bonus in place of general DMG Bonus
  const boosted = damage({ stats: [ownBuff.combat.common_dmg_.add(0.3)] })
  hits.forEach((name, i) => {
    const ratio = name.endsWith('_specialLuminize_dmg') ? 1 : 1.3
    expect(boosted[i] / plain[i], name).toBeCloseTo(ratio, 6)
  })
})

// 3.4 dm-localization/assets/locales/en/disc_FeatheredFate_gen.json, 4-piece.
it('keeps Lumiflux membership and Feathered Fate without gaining an Attribute Anomaly', () => {
  const view = squad([
    {
      key,
      stats: [
        ...discTagMapNodeEntries({}, { FeatheredFate: 4 }),
        conditionalEntries('FeatheredFate', key, null)('entersOrActive', 1),
      ],
    },
    { key: 'Jane' },
  ]).calc.withTag({ src: key, dst: key })
  expect(view.compute(own.char.attribute).val).toBe('lumiflux')
  expect(view.compute(team.common.count.lumiflux).val).toBe(1)
  expect(view.compute(team.common.count.physical).val).toBe(1)
  expect(
    view.compute(read(FeatheredFate.buffs.set4_buff_.tag)).val
  ).toBeCloseTo(0.15)
  expect(
    view
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.q === 'anomalyDmg')
  ).toHaveLength(0)
})

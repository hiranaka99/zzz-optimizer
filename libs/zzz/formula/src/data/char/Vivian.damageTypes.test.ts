import { formulas } from '../testFormulas'
import type { DamageType } from '../util'
import { enemy, enemyDebuff, own, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Vivian'

type Hit = keyof (typeof formulas)[typeof key] & string

const prophecy: Hit = 'core_prophecy_dmg'
const guard: Hit = 'QuickAssistFrostwingGuard_0:standardDmg'
const guardDaze: Hit = 'QuickAssistFrostwingGuard_0:dazeBuildup'
const guardBuildup: Hit = 'QuickAssistFrostwingGuard_0:anomBuildup'

/** Hits are never a CRIT, so the ratios show nothing else */
const hit = (
  name: Hit,
  build: Omit<SquadMember, 'key'> = {},
  extra: Parameters<typeof squad>[1] = []
) => squad([{ key, ...build }], extra, 'nonCrit').formula(key, name)

const typeBonus = (type: DamageType) => ({
  stats: ownBuff.combat.dmg_.addWithDmgType(type, 0.5),
})
type Attr = 'physical' | 'ether' | 'fire'
const attrBonus = (attr: Attr, value = 0.5) => ({
  stats: [ownBuff.combat.dmg_[attr].add(value)],
})
const resRed = (attr: Attr, value: number) => [
  enemyDebuff.common.resRed_[attr].add(value),
]

// Vivian deals no DMG with a bonus of her own here, so a +50% bonus is x1.5.
// 794 / (794 + 953) is the DEF Multiplier at Lv. 60 against 953 DEF.
const defMult = 794 / (794 + 953)

describe("Vivian's Prophecy", () => {
  it('is Basic Attack DMG', () => {
    const base = hit(prophecy)
    expect(base).toBeGreaterThan(0)
    expect(hit(prophecy, typeBonus('basic')) / base).toBeCloseTo(1.5)
    for (const type of ['exSpecial', 'dash', 'quickAssist', 'anomaly'] as const)
      expect(hit(prophecy, typeBonus(type)) / base, type).toBeCloseTo(1)
  })

  it('is Ether DMG', () => {
    const base = hit(prophecy)
    expect(hit(prophecy, attrBonus('ether')) / base).toBeCloseTo(1.5)
    expect(hit(prophecy, attrBonus('physical')) / base).toBeCloseTo(1)
  })

  // HakushinData c89ce79, character/1331.json:1634
  it('deals 55% of her ATK', () => {
    for (const atk of [0, 1000]) {
      const vivian = squad(
        [{ key, stats: [ownBuff.combat.atk.add(atk)] }],
        [],
        'nonCrit'
      )
      expect(vivian.formula(key, prophecy)).toBeCloseTo(
        0.55 * vivian.final(key, 'atk') * defMult
      )
    }
  })
})

// 48.8% Physical and 146.4% Ether out of 195.2% at Lv. 12, see #512
describe("Vivian's Quick Assist: Frostwing Guard", () => {
  it('deals a quarter of its DMG as Physical and the rest as Ether', () => {
    const base = hit(guard)
    expect(base).toBeGreaterThan(0)
    expect(hit(guard, attrBonus('physical', 1)) / base).toBeCloseTo(1.25)
    expect(hit(guard, attrBonus('ether', 1)) / base).toBeCloseTo(1.75)
    expect(hit(guard, attrBonus('fire', 1)) / base).toBeCloseTo(1)
  })

  it("reads the enemy's RES for each share's own attribute", () => {
    const base = hit(guard)
    expect(hit(guard, {}, resRed('physical', 0.2)) / base).toBeCloseTo(1.05)
    expect(hit(guard, {}, resRed('ether', 0.2)) / base).toBeCloseTo(1.15)
    expect(hit(guard, {}, resRed('fire', 0.2)) / base).toBeCloseTo(1)
    expect(
      hit(guard, {}, [enemy.common.res_.ether.add(0.4)]) / base
    ).toBeCloseTo(0.25 + 0.75 * 0.6)
  })

  // HakushinData c89ce79, character/1331.json:1297-1302 and 1323-1330
  it.each([
    [1, 0.973, 0.487],
    [12, 1.952, 0.74],
  ])(
    'keeps its whole DMG and Daze Multiplier at Lv. %i',
    (assist, dmg, daze) => {
      const vivian = squad([{ key, skills: { assist } }], [], 'nonCrit')
      expect(vivian.formula(key, guard)).toBeCloseTo(
        dmg * vivian.final(key, 'atk') * defMult
      )
      expect(vivian.formula(key, guardDaze) / hit('dazeInst')).toBeCloseTo(daze)
    }
  )

  it('takes Quick Assist bonuses on both shares, and flat DMG once', () => {
    const base = hit(guard)
    expect(hit(guard, typeBonus('quickAssist')) / base).toBeCloseTo(1.5)
    expect(hit(guard, typeBonus('basic')) / base).toBeCloseTo(1)
    expect(
      hit(guard, { stats: [ownBuff.combat.flat_dmg.add(1000)] }) - base
    ).toBeCloseTo(1000 * defMult)
  })

  it('builds up only Ether Anomaly, with all of its buildup', () => {
    const base = hit(guardBuildup)
    expect(formulas[key][guardBuildup].tag.attribute).toBe('ether')
    // The row lists 35.34 (character/1331.json:1309), and this target 100
    expect(base / hit('anomalyBuildupInst')).toBeCloseTo(0.3534)
    const withBuildup = (attr: Attr) =>
      hit(guardBuildup, {
        stats: [ownBuff.combat.anomBuildup_[attr].add(0.5)],
      })
    expect(withBuildup('ether') / base).toBeCloseTo(1.5)
    expect(withBuildup('physical') / base).toBeCloseTo(1)
  })

  it('stays one target per DMG, Daze and Anomaly Buildup', () => {
    const { calc } = squad([{ key }])
    const listed = calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.name === 'QuickAssistFrostwingGuard_0')
    expect(listed.map(({ tag }) => tag.q).sort()).toEqual([
      'anomBuildup',
      'dazeBuildup',
      'standardDmg',
    ])
  })
})

describe("Vivian's other hits", () => {
  it.each([
    ['BasicAttackFeatheredStrike_0', 'physical', 'basic'],
    ['BasicAttackFeatheredStrike_3', 'ether', 'basic'],
    ['BasicAttackFeatherbloom_0', 'ether', 'basic'],
    ['AssistFollowUpFeatherbladeExecution_0', 'ether', 'assistFollowUp'],
  ] as const)('keep %s as %s %s DMG', (name, attribute, type) => {
    const dmg = `${name}:standardDmg` as Hit
    const base = hit(dmg)
    const other = attribute === 'ether' ? 'physical' : 'ether'
    expect(hit(dmg, attrBonus(attribute)) / base).toBeCloseTo(1.5)
    expect(hit(dmg, attrBonus(other)) / base).toBeCloseTo(1)
    expect(hit(dmg, typeBonus(type)) / base).toBeCloseTo(1.5)
  })

  // HakushinData c89ce79, character/1331.json:1854 and 1866
  it('keep the ATK of M4 and the Ether DMG of M6', () => {
    const withAtk = (used: number) =>
      squad([
        { key, mindscape: 4, conds: { fluttering_featherbloom_used: used } },
      ])
    expect(
      withAtk(1).final(key, 'atk') / withAtk(0).final(key, 'atk')
    ).toBeCloseTo(1.12)
    // The Physical share of Frostwing Guard gains nothing from M6
    const m6 = (name: Hit) =>
      hit(name, { mindscape: 6 }) / hit(name, { mindscape: 5 })
    expect(m6(prophecy)).toBeCloseTo(1.4)
    expect(m6(guard)).toBeCloseTo(1 + 0.75 * 0.4)
  })
})

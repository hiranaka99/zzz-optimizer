import { validateFormulaRef } from '../../savedTarget'
import { formulas } from '../testFormulas'
import {
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { type CritMode, squad } from './testSquad'

const key = 'Seth' as const
type Formula = keyof (typeof formulas)[typeof key] & string

// Core Passive text, HakushinData c89ce79, character/1271.json:1565: 80% of
// Seth's initial ATK at Core F, up to 3,000 points. Mindscape 1 (line 1585)
// raises the shield and its limit by 30%.
// The game file reads the initial ATK (`property(Attack)`):
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SethAbility/Seth_UniqueSkill.json#L48-L63
describe("Seth's Shield of Firm Resolve", () => {
  const shieldBuild = (
    mindscape: number,
    stats: TagMapNodeEntries = [],
    core = 6
  ) => squad([{ key, mindscape, core, stats }])
  const shield = (view: ReturnType<typeof shieldBuild>) =>
    view.formula(key, 'core_shield')

  it.each([
    [0, 0.8],
    [1, 0.8 * 1.3],
    [6, 0.8 * 1.3],
  ])('at Mindscape %i, is initial ATK × %d', (mindscape, ratio) => {
    for (const atk of [0, 500, 2000]) {
      const view = shieldBuild(mindscape, [ownBuff.initial.atk.add(atk)])
      const initial = view.initial(key, 'atk')
      expect(initial).toBeGreaterThan(atk)
      expect(shield(view)).toBeCloseTo(initial * ratio, 6)
    }
  })

  it.each([
    [0, 0.4],
    [1, 0.5],
    [5, 0.76],
  ])('at Core level %i, is initial ATK × %d', (core, ratio) => {
    const view = shieldBuild(0, [], core)
    expect(shield(view)).toBeCloseTo(view.initial(key, 'atk') * ratio, 6)
  })

  it.each([0, 1])('at Mindscape %i, ignores +100%% combat ATK', (mindscape) => {
    const plain = shieldBuild(mindscape)
    const buffed = shieldBuild(mindscape, [ownBuff.combat.atk_.add(1)])
    expect(buffed.final(key, 'atk')).toBeCloseTo(2 * plain.final(key, 'atk'), 6)
    expect(shield(plain)).toBeGreaterThan(0)
    expect(shield(buffed)).toBeCloseTo(shield(plain), 6)
  })

  it("ignores a teammate's combat ATK buff", () => {
    const withSoukaku = (flyTheFlag: number) =>
      squad([{ key }, { key: 'Soukaku', conds: { flyTheFlag } }])
    const [plain, buffed] = [withSoukaku(0), withSoukaku(1)]
    expect(buffed.final(key, 'atk')).toBeGreaterThan(plain.final(key, 'atk'))
    expect(shield(buffed)).toBeCloseTo(shield(plain), 6)
  })

  it.each([
    [0, 3000],
    [1, 3900],
    [6, 3900],
  ])('at Mindscape %i, is limited to %i', (mindscape, limit) => {
    const view = shieldBuild(mindscape, [ownBuff.initial.atk.add(5000)])
    expect(shield(view)).toBeCloseTo(limit, 6)
  })
})

const finishingMove = 'BasicAttackLightningStrikeElectrified_1:standardDmg'

/**
 * Seth with skill levels of 16 at Mindscapes 5 and 6. The enemy has no DEF and
 * no Electric RES, so without DMG Bonuses a hit deals its Base DMG.
 */
const build = (
  mindscape: number,
  stats: TagMapNodeEntries = [],
  extra: TagMapNodeEntries = [],
  critMode: CritMode = 'nonCrit'
) =>
  squad(
    [
      {
        key,
        mindscape,
        skills: { basic: 12, dodge: 12, special: 12, assist: 12, chain: 12 },
        stats,
      },
    ],
    [enemy.common.def.add(-953), ...extra],
    critMode
  )

/** The tags of the direct DMG targets that the sheet lists */
const listedDmg = ({ calc }: ReturnType<typeof build>) =>
  calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .map(({ tag }) => tag)
    .filter(({ q }) => q === 'standardDmg')

// Mindscape 6 text, HakushinData c89ce79, character/1271.json:1615: "When Seth
// lands a Finishing Move on an enemy with Basic Attack: Lightning Strike -
// Electrified, it deals additional damage equal to 500% of his ATK. The attack
// is guaranteed to trigger a critical hit, and CRIT DMG is increased by 60%."
// The game changes the Finishing Move's own hit, and reads the combat ATK:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/SethAbility/Seth_Talent_04.json#L16-L69
describe("Seth M6's Finishing Move", () => {
  // HakushinData c89ce79, character/1271.json:513, at skill level 16
  const mult = 4.242 + 15 * 0.386

  it('adds 5 × combat ATK to its Base DMG', () => {
    for (const combatAtk of [0, 1]) {
      const stats = [ownBuff.combat.atk_.add(combatAtk)]
      const [m5, m6] = [build(5, stats), build(6, stats)]
      const atk = m6.final(key, 'atk')
      expect(atk).toBeCloseTo(m6.initial(key, 'atk') * (1 + combatAtk), 6)
      expect(m5.formula(key, finishingMove) / atk).toBeCloseTo(mult, 6)
      expect(m6.formula(key, finishingMove) / atk).toBeCloseTo(mult + 5, 6)
    }
  })

  it('always crits, with 60% more CRIT DMG', () => {
    const damage = (mindscape: number, critMode: CritMode) =>
      build(mindscape, [], [], critMode).formula(key, finishingMove)
    const m6 = build(6)
    const [crit, critDmg] = [m6.final(key, 'crit_'), m6.final(key, 'crit_dmg_')]
    expect(crit).toBeLessThan(0.1)

    expect(damage(5, 'avg') / damage(5, 'nonCrit')).toBeCloseTo(
      1 + crit * critDmg,
      6
    )
    expect(damage(6, 'avg') / damage(6, 'nonCrit')).toBeCloseTo(
      1 + critDmg + 0.6,
      6
    )
    expect(damage(6, 'avg')).toBeCloseTo(damage(6, 'crit'), 6)
  })

  it('scales as a whole with Electric and Basic Attack bonuses', () => {
    const base = build(6).formula(key, finishingMove)
    const ratio = (stats: TagMapNodeEntries, extra: TagMapNodeEntries = []) =>
      build(6, stats, extra).formula(key, finishingMove) / base
    const { dmg_ } = ownBuff.combat
    const electricRes = enemy.common.res_.electric.add(0.4)
    const resRed = enemyDebuff.common.resRed_.electric.add(0.25)

    expect(ratio([dmg_.electric.add(1)])).toBeCloseTo(2, 6)
    expect(ratio(dmg_.addWithDmgType('basic', 0.2))).toBeCloseTo(1.2, 6)
    expect(ratio([], [electricRes])).toBeCloseTo(0.6, 6)
    expect(ratio([], [electricRes, resRed])).toBeCloseTo(0.85, 6)

    // Bonuses that belong to other hits
    expect(
      ratio([
        dmg_.physical.add(0.3),
        ...dmg_.addWithDmgType('exSpecial', 0.2),
        ...dmg_.addWithDmgType('chain', 0.2),
      ])
    ).toBeCloseTo(1, 6)
  })

  it.each(['nonCrit', 'avg'] as const)(
    'is the only %s value that Mindscape 6 changes',
    (critMode) => {
      const [m5, m6] = [build(5, [], [], critMode), build(6, [], [], critMode)]
      const others = (Object.keys(formulas[key]) as Formula[]).filter(
        (name) => name !== finishingMove
      )
      for (const name of [
        'BasicAttackLightningStrikeElectrified_0:standardDmg',
        'BasicAttackLightningStrikeElectrified_1:dazeBuildup',
        'BasicAttackLightningStrikeElectrified_1:anomBuildup',
        'UltimateJusticePrevails_0:standardDmg',
      ] satisfies Formula[]) {
        expect(others).toContain(name)
        expect(m5.formula(key, name), name).toBeGreaterThan(0)
      }
      for (const name of others)
        expect(m6.formula(key, name), name).toBeCloseTo(
          m5.formula(key, name),
          6
        )
    }
  )
})

describe("Seth M6's former standalone target", () => {
  it.each([0, 5, 6])(
    'is not listed at Mindscape %i, and every DMG target has an attribute',
    (mindscape) => {
      const targets = listedDmg(build(mindscape))
      const names = targets.map(({ name }) => name)
      expect(names).toContain('BasicAttackLightningStrikeElectrified_1')
      expect(names).not.toContain('m6_dmg')
      expect(targets.filter(({ attribute }) => !attribute)).toEqual([])
    }
  )

  it('is dropped from saved data', () => {
    const saved = (name: string) =>
      validateFormulaRef({ sheet: key, name, dim: 'standardDmg' })
    expect(saved('BasicAttackLightningStrikeElectrified_1')).toBeDefined()
    expect(saved('m6_dmg')).toBeUndefined()
  })
})

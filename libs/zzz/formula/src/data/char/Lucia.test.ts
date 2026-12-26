import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  conditionalEntries,
  enemy,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { type CritMode, type SquadMember, squad } from './testSquad'

const key = 'Lucia'
const charge = 'UltimateChargeGreatArmor_0:standardDmg'
const mainStrike = 'UltimateChargeGreatArmor_1:standardDmg'

/**
 * Lucia with skill levels of 12 at Mindscape 0. The enemy has no DEF and no
 * Ether RES, so without DMG Bonuses a hit deals its Base DMG.
 */
function build({
  mindscape = 0,
  special = 12,
  hp = 0,
  atk = 0,
  etherVeil = 0,
  otherEtherVeil = 0,
  critMode = 'nonCrit' as CritMode,
} = {}) {
  return squad(
    [
      {
        key,
        mindscape,
        skills: { basic: 12, dodge: 12, special, assist: 12, chain: 12 },
        stats: [ownBuff.initial.hp.add(hp), ownBuff.initial.atk.add(atk)],
        conds: { etherVeil, otherEtherVeil },
      },
    ],
    [enemy.common.def.add(-953)],
    critMode
  )
}

// HakushinData c89ce79, character/1451.json. "This Ultimate is a Harmony"
// (line 1119), with the rows Charge Single-Hit (1184) and Ultimate (1210):
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1119
describe("Lucia's Ultimate: Charge, Great Armor!", () => {
  // EX Special text (line 860): "When any Harmony deals DMG, Lucia increases the
  // final attack's DMG by an additional 34% + 3% × level of her Max HP."
  it('adds Max HP to the Base DMG of the Ultimate, not of the Charge', () => {
    const plain = build()
    const view = build({
      hp: 24000 - plain.final(key, 'hp'),
      atk: 2000 - plain.final(key, 'atk'),
    })
    expect(view.final(key, 'hp')).toBeCloseTo(24000, 6)
    expect(view.final(key, 'atk')).toBeCloseTo(2000, 6)
    // 186.5% × 2,000
    expect(view.formula(key, charge)).toBeCloseTo(3730, 4)
    // 3,805.7% × 2,000 + 70% × 24,000
    expect(view.formula(key, mainStrike)).toBeCloseTo(92914, 4)
  })

  it.each([
    { special: 1, etherVeil: 0, gain: 3700 },
    { special: 12, etherVeil: 0, gain: 7000 },
    // Final Max HP: Ether Veil: Wellspring's 5% counts too
    { special: 12, etherVeil: 1, gain: 7350 },
  ])(
    'gains $gain Base DMG on the Ultimate only from 10,000 HP at Special Attack Lv. $special with Wellspring $etherVeil',
    ({ special, etherVeil, gain }) => {
      const base = build({ special, etherVeil })
      const more = build({ special, etherVeil, hp: 10000 })
      expect(more.final(key, 'atk')).toEqual(base.final(key, 'atk'))
      expect(
        more.formula(key, mainStrike) - base.formula(key, mainStrike)
      ).toBeCloseTo(gain, 4)
      expect(more.formula(key, charge)).toEqual(base.formula(key, charge))
    }
  )

  // Mindscape 2 text (line 1851): "While Lucia is inside Ether Veil:
  // Wellspring, Harmony deals 15% more DMG."
  it.each([
    { mindscape: 1, etherVeil: 1, bonus: 0 },
    { mindscape: 2, etherVeil: 0, bonus: 0 },
    { mindscape: 2, etherVeil: 1, bonus: 0.15 },
  ])(
    'gains $bonus DMG Bonus on both hits at M$mindscape with Wellspring $etherVeil',
    ({ mindscape, etherVeil, bonus }) => {
      const base = build({ etherVeil })
      const view = build({ mindscape, etherVeil })
      for (const hit of [charge, mainStrike] as const)
        expect(view.formula(key, hit) / base.formula(key, hit)).toBeCloseTo(
          1 + bonus,
          6
        )
    }
  )

  // Mindscape 6 text (line 1875): "When Lucia is inside any Ether Veil, [...]
  // Harmony always triggers a CRIT with Harmony CRIT DMG increased by 30%."
  it('always crits on both hits at M6 in any Ether Veil, with 30% more CRIT DMG', () => {
    const view = build({ mindscape: 6, etherVeil: 1 })
    const [crit, critDmg] = [
      view.final(key, 'crit_'),
      view.final(key, 'crit_dmg_'),
    ]
    expect(crit).toBeLessThan(0.1)
    const critMult = (
      hit: typeof charge | typeof mainStrike,
      mindscape: number,
      veil: { etherVeil?: number; otherEtherVeil?: number },
      critMode: CritMode
    ) =>
      build({ mindscape, ...veil, critMode }).formula(key, hit) /
      build({ mindscape, ...veil }).formula(key, hit)

    for (const hit of [charge, mainStrike] as const) {
      for (const veil of [{ etherVeil: 1 }, { otherEtherVeil: 1 }]) {
        expect(critMult(hit, 6, veil, 'avg')).toBeCloseTo(1 + critDmg + 0.3, 6)
        expect(critMult(hit, 6, veil, 'crit')).toBeCloseTo(1 + critDmg + 0.3, 6)
        expect(critMult(hit, 5, veil, 'avg')).toBeCloseTo(1 + crit * critDmg, 6)
      }
      expect(critMult(hit, 6, {}, 'avg')).toBeCloseTo(1 + crit * critDmg, 6)
    }
  })
})

const harmony = 'SpecialAttackSymphonyOfTheReaperStorm_1:standardDmg'

type Teammate = 'Yidhari' | 'Zhao' | 'Aria' | 'NangongYu' | 'Sunna' | 'Cissia'
type VeilSetup = {
  /** Lucia's own toggles */
  own?: Record<string, number>
  /** Teammates with their Ether Veil on */
  veils?: readonly Teammate[]
  /** Teammates with their Ether Veil off */
  others?: readonly CharacterKey[]
}

// Fills Lucia's level 60, Core F Max HP up to 20,000
const extraHp = 20000 - squad([{ key }]).initial(key, 'hp')

/**
 * Lucia with an initial Max HP of 20,000, 5% CRIT Rate and 50% CRIT DMG
 * (HakushinData, lines 56-57), in Darkbreaker
 */
function veilSquad(
  { own = {}, veils = [], others = [] }: VeilSetup,
  {
    mindscape = 0,
    skill = 12,
    atk = 0,
    critMode = 'nonCrit' as CritMode,
    extra = [] as TagMapNodeEntries,
  } = {}
) {
  const members: SquadMember[] = [
    {
      key,
      mindscape,
      skills: {
        basic: skill,
        dodge: skill,
        special: skill,
        assist: skill,
        chain: skill,
      },
      stats: [ownBuff.initial.hp.add(extraHp), ownBuff.combat.atk.add(atk)],
      conds: { darkbreaker: 1, ...own },
    },
    ...veils.map((veil) => ({
      key: veil,
      conds: { [veil === 'Zhao' ? 'etherVeilWellspring' : 'etherVeil']: 1 },
    })),
    ...others.map((other) => ({ key: other })),
  ]
  return squad(members, extra, critMode)
}

// HakushinData c89ce79, character/1451.json. Mindscape 2 (line 1851) needs Ether
// Veil: Wellspring, and Mindscape 6 (line 1875) any Ether Veil:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1851
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1875
it("raises a teammate's DMG with Dreamer's Nursery Rhyme by her Core Skill level", () => {
  const anby = (core: number, dreamersNurseryRhyme: number) =>
    squad([
      { key, core, conds: { dreamersNurseryRhyme } },
      { key: 'Anby' },
    ]).formula('Anby', 'BasicAttackTurboVolt_0:standardDmg')
  // Core Passive: +20% DMG at Core Skill level 6, +15% at level 3
  expect(anby(6, 1) / anby(6, 0)).toBeCloseTo(1.2)
  expect(anby(3, 1) / anby(3, 0)).toBeCloseTo(1.15)
})

describe("Lucia's Mindscapes in an Ether Veil", () => {
  /**
   * What the squad gains at `mindscape`. ATK and Harmony DMG are compared with
   * Mindscape 1, in the same Ether Veils and at the same skill levels.
   */
  function effects(
    setup: VeilSetup,
    mindscape: number,
    extra: TagMapNodeEntries = []
  ) {
    // Mindscapes 3 and 5 each add 2 skill levels
    const skill = 12 - (mindscape >= 3 ? 2 : 0) - (mindscape >= 5 ? 2 : 0)
    const build = { mindscape, skill, extra }
    const { initial, final, formula } = veilSquad(setup, build)
    const { veils = [], others = [] } = setup
    const members: CharacterKey[] = [key, ...veils, ...others]
    const atk =
      final(key, 'atk') -
      veilSquad(setup, { mindscape: 1, extra }).final(key, 'atk')
    const nonCrit = formula(key, harmony)
    const critMult = (critMode: CritMode) =>
      veilSquad(setup, { ...build, critMode }).formula(key, harmony) / nonCrit
    return {
      initialHp: initial(key, 'hp'),
      atk,
      average: critMult('avg'),
      crit: critMult('crit'),
      harmonyDmg:
        nonCrit /
        veilSquad(setup, { mindscape: 1, atk, extra }).formula(key, harmony),
      sheerDmg: members.map((member) => final(member, 'sheer_dmg_')),
      squadHp: members.map(
        (member) => final(member, 'hp') / initial(member, 'hp')
      ),
    }
  }
  type Expected = {
    /** Mindscape 6 is active */
    m6: boolean
    /** Mindscape 2 is active */
    m2: boolean
    wellspring: boolean
    /** CRIT DMG without Mindscape 6 */
    critDmg?: number
    /** DMG Bonus from the squad, without Mindscape 2 */
    squadDmg?: number
  }
  function check(
    actual: ReturnType<typeof effects>,
    { m6, m2, wellspring, critDmg = 0.5, squadDmg = 0 }: Expected
  ) {
    expect(actual.initialHp).toBeCloseTo(20000, 6)
    // 2% of the initial Max HP, not of the 21,000 in Wellspring
    expect(actual.atk).toBeCloseTo(m6 ? 400 : 0, 6)
    expect(actual.crit).toBeCloseTo(1 + critDmg + (m6 ? 0.3 : 0), 6)
    expect(actual.average).toBeCloseTo(
      m6 ? 1.3 + critDmg : 1 + 0.05 * critDmg,
      6
    )
    // Mindscape 2's 15% adds to the squad's DMG Bonus
    expect(actual.harmonyDmg).toBeCloseTo(
      m2 ? (1 + squadDmg + 0.15) / (1 + squadDmg) : 1,
      6
    )
    for (const sheerDmg of actual.sheerDmg)
      expect(sheerDmg).toBeCloseTo(m2 ? 0.15 : 0, 8)
    for (const ratio of actual.squadHp)
      expect(ratio).toBeCloseTo(wellspring ? 1.05 : 1, 8)
  }

  const own = { etherVeil: 1 }
  const other = { otherEtherVeil: 1 }
  // Cissia's Ether Veil: Cold-Blooded also gives the squad 5% CRIT DMG
  // (HakushinData c89ce79, character/1521.json:1013)
  const cissia = 0.05
  // Lucia's Additional Ability gives 30% in Darkbreaker with a Rupture or Stun
  // Agent: Yidhari or Nangong Yu (character/1451.json:1826)
  const ability = 0.3
  // Zhao's Additional Ability gives the squad 10% DMG in any Ether Veil at up to
  // 15,000 initial Max HP (HakushinData c89ce79, character/1341.json:1542)
  const zhao = 0.1

  describe.each<{
    name: string
    setup: VeilSetup
    wellspring: boolean
    critDmg?: number
    squadDmg?: number
  }>([
    {
      name: 'her other-Ether-Veil toggle',
      setup: { own: other },
      wellspring: false,
    },
    {
      name: "Aria's Delusion Reprise",
      setup: { veils: ['Aria'] },
      wellspring: false,
    },
    {
      name: "Nangong Yu's Delusion Reprise",
      setup: { veils: ['NangongYu'] },
      wellspring: false,
      critDmg: 0.5 + ability,
    },
    {
      name: "Sunna's Delusion Reprise",
      setup: { veils: ['Sunna'] },
      wellspring: false,
    },
    {
      name: "Cissia's Cold-Blooded",
      setup: { veils: ['Cissia'] },
      wellspring: false,
      critDmg: 0.5 + cissia,
    },
    { name: 'her Wellspring', setup: { own }, wellspring: true },
    {
      name: "Yidhari's Wellspring",
      setup: { veils: ['Yidhari'] },
      wellspring: true,
      critDmg: 0.5 + ability,
    },
    {
      name: "Zhao's Wellspring",
      setup: { veils: ['Zhao'] },
      wellspring: true,
      squadDmg: zhao,
    },
    {
      name: 'both of her toggles',
      setup: { own: { ...own, ...other } },
      wellspring: true,
    },
    {
      name: 'two other Ether Veils and her toggle',
      setup: { own: other, veils: ['Aria', 'Cissia'] },
      wellspring: false,
      critDmg: 0.5 + cissia,
    },
    {
      name: 'three Wellsprings and her toggle',
      setup: { own: { ...own, ...other }, veils: ['Yidhari', 'Zhao'] },
      wellspring: true,
      critDmg: 0.5 + ability,
      squadDmg: zhao,
    },
    {
      name: "a teammate's Wellspring and another Ether Veil",
      setup: { veils: ['Yidhari', 'Cissia'] },
      wellspring: true,
      critDmg: 0.5 + ability + cissia,
    },
  ])('with $name', ({ setup, wellspring, critDmg, squadDmg }) => {
    it('gives Mindscape 6 once, and Mindscape 2 only in Wellspring', () => {
      check(effects(setup, 6), {
        m6: true,
        m2: wellspring,
        wellspring,
        critDmg,
        squadDmg,
      })
    })

    it.each([2, 5])('gives no Mindscape 6 at M%i', (mindscape) => {
      check(effects(setup, mindscape), {
        m6: false,
        m2: wellspring,
        wellspring,
        critDmg,
        squadDmg,
      })
    })

    it('gives no Mindscape 2 at M1', () => {
      check(effects(setup, 1), { m6: false, m2: false, wellspring, critDmg })
    })
  })

  const off = { m6: false, m2: false, wellspring: false }
  it('gives nothing at M6 with every Ether Veil off', () => {
    check(effects({ others: ['Aria', 'Cissia'] }, 6), off)
    check(effects({ others: ['Zhao', 'Sunna'] }, 6), off)
  })

  it.each([
    ['Yidhari', 'etherVeil'],
    ['Zhao', 'etherVeilWellspring'],
    ['Aria', 'etherVeil'],
    ['NangongYu', 'etherVeil'],
    ['Sunna', 'etherVeil'],
    ['Cissia', 'etherVeil'],
  ] as const)(
    'ignores a saved Ether Veil from an absent %s',
    (absent, toggle) => {
      const saved = [conditionalEntries(absent, absent, null)(toggle, 1)]
      check(effects({ others: ['Piper'] }, 6, saved), off)
      // Nor does it add to an Ether Veil that is on
      check(effects({ own: other, others: ['Piper'] }, 6, saved), {
        ...off,
        m6: true,
      })
    }
  )
})

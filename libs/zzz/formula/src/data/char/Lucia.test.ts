import { enemy, ownBuff } from '../util'
import { type CritMode, squad } from './testSquad'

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
  critMode = 'nonCrit' as CritMode,
} = {}) {
  return squad(
    [
      {
        key,
        mindscape,
        skills: { basic: 12, dodge: 12, special, assist: 12, chain: 12 },
        stats: [ownBuff.initial.hp.add(hp), ownBuff.initial.atk.add(atk)],
        conds: { etherVeil },
      },
    ],
    [enemy.common.def.add(-953)],
    critMode
  )
}

// HakushinData c89ce79, character/1451.json. "This Ultimate is a Harmony"
// (line 1119), with the rows Charge Single-Hit (1184) and Ultimate (1211):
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
  it('always crits on both hits at M6 in an Ether Veil, with 30% more CRIT DMG', () => {
    const view = build({ mindscape: 6, etherVeil: 1 })
    const [crit, critDmg] = [
      view.final(key, 'crit_'),
      view.final(key, 'crit_dmg_'),
    ]
    expect(crit).toBeLessThan(0.1)
    const critMult = (
      hit: typeof charge | typeof mainStrike,
      mindscape: number,
      etherVeil: number,
      critMode: CritMode
    ) =>
      build({ mindscape, etherVeil, critMode }).formula(key, hit) /
      build({ mindscape, etherVeil }).formula(key, hit)

    for (const hit of [charge, mainStrike] as const) {
      expect(critMult(hit, 6, 1, 'avg')).toBeCloseTo(1 + critDmg + 0.3, 6)
      expect(critMult(hit, 6, 1, 'crit')).toBeCloseTo(1 + critDmg + 0.3, 6)
      for (const [mindscape, etherVeil] of [
        [5, 1],
        [6, 0],
      ]) {
        expect(critMult(hit, mindscape, etherVeil, 'avg')).toBeCloseTo(
          1 + crit * critDmg,
          6
        )
      }
    }
  })
})

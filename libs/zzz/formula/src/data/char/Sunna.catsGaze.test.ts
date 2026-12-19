import { own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { squad } from './testSquad'

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:1569–1653,1679.
// Soldier11.json:1–34, Core 0. Normalize ATK to 1,000 and add 10 flat DMG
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

// 3.4 Soldier11.json and Ellen.json:1–34. Only Warmup Sparks should take
// the synthetic Basic Attack bonus (34.4% at Lv1, Soldier11.json:38–45).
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

it('does not offer Cat’s Gaze to Stun or Support agents', () => {
  const { calc } = squad([{ key: 'Anby' }, { key: 'Sunna' }])
  for (const member of ['Anby', 'Sunna'] as const) {
    const view = calc.withTag({ src: member, dst: member })
    expect(
      view.listFormulas(own.listing.formulas).map(({ tag }) => tag.name)
    ).not.toContain('catsGaze')
  }
})

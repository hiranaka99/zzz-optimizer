import type { TagMapNodeEntries } from '../util'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Sunna'
const naughtyCat = 'BasicAttackNaughtyCatSpotted_0:standardDmg'
const chain = 'ChainAttackDontMessWithTheCat_0:standardDmg'

// Bubblegum "inherits Sunna's initial ATK". HakushinData c89ce79,
// character/1491.json:278, and:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Summer_SummonCat_Normal.json#L5-L12
describe('Sunna — Basic Attack: Naughty Cat Spotted', () => {
  const base = squad([{ key }]).initial(key, 'atk')
  /** Sunna at 2,908 initial ATK, before `stats` */
  const build = (
    conds: Record<string, number> = {},
    stats: TagMapNodeEntries = []
  ) =>
    squad([
      {
        key,
        conds,
        stats: [ownBuff.initial.atk.add(2908 - base), ...stats],
      },
    ])
  const plain = build()

  // Skill Lv. 11: 208% + 10 × 19%. Sunna has 5% CRIT Rate and 50% CRIT DMG, and
  // a Lv. 60 attacker keeps 794 / (794 + 953) of the DMG.
  // HakushinData c89ce79, character/1491.json:503-504
  it('deals 398% of initial ATK at Lv. 11', () => {
    expect(plain.initial(key, 'atk')).toBeCloseTo(2908, 6)
    expect(plain.formula(key, naughtyCat)).toBeCloseTo(
      2908 * 3.98 * (1 + 0.05 * 0.5) * (794 / (794 + 953)),
      6
    )
  })

  it.each<[string, number, Record<string, number>, TagMapNodeEntries?]>([
    // 30% of 2,908 initial ATK
    ['Angelic Chord-ination', 872.4, { angelicChordination: 1 }],
    // HakushinData c89ce79, character/1491.json:706
    ['Delusion Reprise', 50, { etherVeil: 1 }],
    ['another combat ATK buff', 1000, {}, [ownBuff.combat.atk.add(1000)]],
    ['combat ATK%', 290.8, {}, [ownBuff.combat.atk_.add(0.1)]],
  ])('ignores the combat ATK of %s', (_, gained, conds, stats) => {
    const buffed = build(conds, stats)
    expect(buffed.final(key, 'atk')).toBeCloseTo(2908 + gained, 6)
    expect(buffed.formula(key, naughtyCat)).toBeCloseTo(
      plain.formula(key, naughtyCat),
      6
    )
    // Her own hits still use it
    expect(buffed.formula(key, chain) / plain.formula(key, chain)).toBeCloseTo(
      (2908 + gained) / 2908,
      6
    )
  })

  it('scales with initial ATK, such as ATK% from Drive Discs', () => {
    const discs = build({}, [ownBuff.initial.atk_.add(0.3)])
    const ratio = discs.initial(key, 'atk') / plain.initial(key, 'atk')
    expect(ratio).toBeGreaterThan(1.05)
    expect(
      discs.formula(key, naughtyCat) / plain.formula(key, naughtyCat)
    ).toBeCloseTo(ratio, 6)
  })

  it('still takes DMG Bonus and CRIT DMG', () => {
    const buffed = build({}, [
      ownBuff.combat.common_dmg_.add(0.2),
      ownBuff.combat.crit_dmg_.add(1),
    ])
    expect(
      buffed.formula(key, naughtyCat) / plain.formula(key, naughtyCat)
    ).toBeCloseTo((1.2 * (1 + 0.05 * 1.5)) / (1 + 0.05 * 0.5), 6)
  })
})

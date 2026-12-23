import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { squad } from './testSquad'

const key = 'Yixuan'
const exSpecial = 'EXSpecialAttackCloudShaper_0:sheerDmg'

// The Additional Ability needs a Stun, Support or Defense teammate, and only it
// grants Meditation: 40% CRIT DMG, plus 20% Sheer DMG at Mindscape 6.
// HakushinData c89ce79, character/1371.json:1997 and :2049
describe('Yixuan — Meditation', () => {
  /** What Meditation adds, and its multiplier on a hit that doesn't crit */
  const meditationGain = (mindscape: number, mates: CharacterKey[]) => {
    const [off, on] = [0, 1].map((meditation) =>
      squad(
        [
          { key, mindscape, conds: { meditation } },
          ...mates.map((key) => ({ key })),
        ],
        [],
        'nonCrit'
      )
    )
    expect(off.formula(key, exSpecial)).toBeGreaterThan(0)
    return {
      critDmg: on.final(key, 'crit_dmg_') - off.final(key, 'crit_dmg_'),
      sheerDmg: on.final(key, 'sheer_dmg_') - off.final(key, 'sheer_dmg_'),
      hit: on.formula(key, exSpecial) / off.formula(key, exSpecial),
    }
  }

  it.each<[string, CharacterKey[]]>([
    ['alone', []],
    ['with Attack and Anomaly teammates', ['Billy', 'Vivian']],
    ['with a Rupture teammate', ['Yidhari']],
  ])('gives nothing at Mindscape 6 %s', (_, mates) => {
    const { critDmg, sheerDmg, hit } = meditationGain(6, mates)
    expect(critDmg).toBeCloseTo(0, 6)
    expect(sheerDmg).toBeCloseTo(0, 6)
    expect(hit).toBeCloseTo(1, 6)
  })

  it.each<[string, CharacterKey]>([
    ['Stun', 'JuFufu'],
    ['Support', 'Nicole'],
    ['Defense', 'Caesar'],
  ])(
    'gives CRIT DMG and Sheer DMG at Mindscape 6 with a %s teammate',
    (_, mate) => {
      const { critDmg, sheerDmg, hit } = meditationGain(6, [mate])
      expect(critDmg).toBeCloseTo(0.4, 6)
      expect(sheerDmg).toBeCloseTo(0.2, 6)
      expect(hit).toBeCloseTo(1.2, 6)
    }
  )

  it('gives only CRIT DMG at Mindscape 5', () => {
    const { critDmg, sheerDmg, hit } = meditationGain(5, ['JuFufu'])
    expect(critDmg).toBeCloseTo(0.4, 6)
    expect(sheerDmg).toBeCloseTo(0, 6)
    expect(hit).toBeCloseTo(1, 6)
  })
})

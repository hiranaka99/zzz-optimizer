import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'PanYinhu'

// Depleted Qi adds to the DMG Bonus of each hit on the enemy, not to the DMG
// Taken Multiplier (#563). HakushinData c89ce79, character/1421.json:1533,1552
describe('Pan Yinhu — Depleted Qi', () => {
  const hits = {
    Anby: 'BasicAttackTurboVolt_0:standardDmg',
    JuFufu: 'BasicAttackTigerSevenFormsFlamingClaw_0:standardDmg',
  } as const
  /** DMG of a hit of the first teammate, who has 80% DMG Bonus */
  const gain = (
    mindscape: number,
    ...[mate, ...others]: [
      keyof typeof hits,
      ...('JuFufu' | 'StarlightBilly')[],
    ]
  ) => {
    const damage = (depleted_qi: number) =>
      squad([
        { key, mindscape, conds: { depleted_qi } },
        { key: mate, stats: [ownBuff.combat.common_dmg_.add(0.8)] },
        ...others.map((key) => ({ key })),
      ]).formula(mate, hits[mate])
    const off = damage(0)
    expect(off).toBeGreaterThan(0)
    return damage(1) / off
  }

  it.each([
    [0, 2 / 1.8],
    [1, 2.1 / 1.8],
  ])(
    'at Mindscape %i, multiplies a hit with +0.8 DMG Bonus by %d',
    (mindscape, ratio) => {
      expect(gain(mindscape, 'JuFufu')).toBeCloseTo(ratio, 6)
    }
  )

  // Only the Additional Ability applies Depleted Qi, so M1 needs its squad too.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/PanYinhu_MathSkill.json#L380-L414
  it('needs another Rupture or Yunkui Summit member, also at Mindscape 1', () => {
    expect(gain(0, 'Anby')).toBeCloseTo(1, 6)
    expect(gain(1, 'Anby')).toBeCloseTo(1, 6)
    // Rupture, but not of Yunkui Summit
    expect(gain(1, 'Anby', 'StarlightBilly')).toBeCloseTo(2.1 / 1.8, 6)
    // Of Yunkui Summit, but not Rupture
    expect(gain(1, 'Anby', 'JuFufu')).toBeCloseTo(2.1 / 1.8, 6)
  })
})

// Meridian Flow gives 18% of Pan Yinhu's initial ATK, up to 540, and 24%, up to
// 720, at Mindscape 6 (#563). HakushinData c89ce79, character/1421.json:1532,1582
describe('Pan Yinhu — Meridian Flow', () => {
  /** Yixuan's final Sheer Force gained from Meridian Flow */
  const gain = (mindscape: number, stats: SquadMember['stats'] = []) => {
    const sheerForce = (meridian_flow: number) =>
      squad([
        { key, mindscape, stats, conds: { meridian_flow } },
        { key: 'Yixuan' },
      ]).final('Yixuan', 'sheerForce')
    return sheerForce(1) - sheerForce(0)
  }

  it.each([
    [0, 180, 540],
    [6, 240, 720],
  ])(
    'at Mindscape %i, adds %d per 1000 initial ATK, up to %d',
    (mindscape, perThousand, cap) => {
      const base = gain(mindscape)
      expect(base).toBeGreaterThan(0)
      expect(gain(mindscape, [ownBuff.combat.atk.add(1000)])).toBeCloseTo(
        base,
        6
      )
      expect(gain(mindscape, [ownBuff.initial.atk.add(1000)])).toBeCloseTo(
        base + perThousand,
        6
      )
      expect(gain(mindscape, [ownBuff.initial.atk.add(5000)])).toBeCloseTo(
        cap,
        6
      )
    }
  )
})

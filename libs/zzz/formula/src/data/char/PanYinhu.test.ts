import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'PanYinhu'

// The Ultimate heals (0.8 + 0.05 * Chain level)% of Max HP per second, and 25%
// more at Mindscape 4+ (#564). HakushinData c89ce79, character/1421.json:970
// and :1571
describe('Pan Yinhu — Ultimate heal over time', () => {
  const ultimate = (chain: number, mindscape: number, hp_ = 0) => {
    const { formula, final } = squad([
      {
        key,
        mindscape,
        skills: { chain },
        stats: [ownBuff.combat.hp_.add(hp_)],
      },
    ])
    return {
      heal: formula(key, 'ultimate_healOverTime'),
      hp: final(key, 'hp'),
    }
  }

  it('doubles when his final Max HP doubles', () => {
    const base = ultimate(11, 0)
    const doubled = ultimate(11, 0, 1)
    expect(base.heal).toBeGreaterThan(0)
    expect(doubled.hp / base.hp).toBeCloseTo(2, 6)
    expect(doubled.heal / base.heal).toBeCloseTo(2, 6)
  })

  // Mindscape 3 adds 2 Chain levels, so 9 is an effective Lv. 11 at Mindscape 4
  it.each([
    [1, 0, 0.0085],
    [11, 0, 0.0135],
    [9, 3, 0.0135],
    [9, 4, 0.016875],
    [11, 4, 0.018125],
  ])(
    'at Chain Lv. %i and Mindscape %i, heals %d of final Max HP',
    (chain, mindscape, ratio) => {
      const { heal, hp } = ultimate(chain, mindscape)
      expect(heal / hp).toBeCloseTo(ratio, 8)
    }
  )
})

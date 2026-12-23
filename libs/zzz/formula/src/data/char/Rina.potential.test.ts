import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/char/Rina'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Rina'
const members: CharacterKey[] = [key, 'Grace', 'Vivian']

/**
 * Rina's PEN Ratio at level 60 and Core F, without equipment: 3.4 HakushinData
 * c89ce79, character/1211.json:239-244
 */
const corePen_ = 0.144

/**
 * Rina with Grace and Vivian
 * @param initialPen_ Rina's initial PEN Ratio, including the 14.4% of her Core
 * @param combatPen_ In-combat PEN Ratio besides Perfect Service
 */
const rinaSquad = (
  potential: number,
  {
    minions_onField = 1,
    initialPen_ = corePen_,
    combatPen_ = 0,
  }: {
    minions_onField?: number
    initialPen_?: number
    combatPen_?: number
  } = {}
) =>
  squad([
    {
      key,
      potential,
      conds: { minions_onField },
      stats: [
        ownBuff.initial.pen_.add(initialPen_ - corePen_),
        ownBuff.combat.pen_.add(combatPen_),
      ],
    },
    { key: 'Grace' },
    { key: 'Vivian' },
  ])

type Options = Parameters<typeof rinaSquad>[1]

/** The flat ATK and DEF that each member gains while the minions are ordered */
const gains = (potential: number, options: Options = {}) => {
  const [off, on] = [0, 1].map((minions_onField) =>
    rinaSquad(potential, { ...options, minions_onField })
  )
  return members.map((member) => ({
    member,
    atk: on.final(member, 'atk') - off.final(member, 'atk'),
    def: on.final(member, 'def') - off.final(member, 'def'),
  }))
}

const expectGains = (
  potential: number,
  options: Options,
  expected: { atk: number; def: number }
) => {
  for (const { member, atk, def } of gains(potential, options)) {
    expect(atk, `${member} ATK`).toBeCloseTo(expected.atk, 6)
    expect(def, `${member} DEF`).toBeCloseTo(expected.def, 6)
  }
}

// 3.4 HakushinData c89ce79, character/1211.json:1654-1714
describe('Rina’s Potential Awakening: Perfect Service', () => {
  it('has the values of each Potential level', () => {
    expect(dm.potential).toEqual({
      pen_: [0, 0, 0.016, 0.016, 0.016, 0.016, 0.016],
      penStep: [0, 0, 0.01, 0.01, 0.01, 0.01, 0.01],
      atk: [0, 0, 3, 4.2, 5.5, 6.7, 8],
      def: [0, 0, 2.5, 3.5, 4.5, 5.5, 6.5],
      max_atk: [0, 0, 576, 576, 576, 576, 576],
      max_def: [0, 0, 468, 468, 468, 468, 468],
    })
  })

  it.each([0, 1])('adds nothing at Potential Lv. %i', (potential) => {
    const options = { initialPen_: 0.704 }
    expect(rinaSquad(potential, options).final(key, 'pen_')).toBeCloseTo(0.704)
    expectGains(potential, options, { atk: 0, def: 0 })
  })

  it.each([2, 3, 4, 5, 6])(
    'raises only her own PEN Ratio by 1.6%% without the minions at Potential Lv. %i',
    (potential) => {
      const options = { minions_onField: 0, initialPen_: 0.704 }
      const [base, awakened] = [1, potential].map((level) =>
        rinaSquad(level, options)
      )
      expect(awakened.initial(key, 'pen_')).toBeCloseTo(0.704, 8)
      expect(awakened.final(key, 'pen_')).toBeCloseTo(0.72, 8)
      for (const mate of members.slice(1))
        expect(awakened.final(mate, 'pen_'), mate).toBe(
          base.final(mate, 'pen_')
        )
      for (const member of members)
        for (const stat of ['atk', 'def'] as const)
          expect(awakened.final(member, stat), `${member} ${stat}`).toBe(
            base.final(member, stat)
          )
    }
  )

  // 28.4% initial + 10% combat + 1.6% Perfect Service = 40% in-combat PEN Ratio
  it.each([
    { potential: 2, atk: 120, def: 100 },
    { potential: 3, atk: 168, def: 140 },
    { potential: 4, atk: 220, def: 180 },
    { potential: 5, atk: 268, def: 220 },
    { potential: 6, atk: 320, def: 260 },
  ])(
    'gives the whole squad $atk ATK and $def DEF for 40% in-combat PEN Ratio at Potential Lv. $potential',
    ({ potential, atk, def }) => {
      const options = { initialPen_: 0.284, combatPen_: 0.1 }
      expect(rinaSquad(potential, options).final(key, 'pen_')).toBeCloseTo(0.4)
      expectGains(potential, options, { atk, def })
    }
  )

  it('does not round the PEN Ratio down to whole percents', () => {
    // 14.4% + 1.6% + 0.5% = 16.5%
    expectGains(6, { combatPen_: 0.005 }, { atk: 132, def: 107.25 })
  })

  // Combat log run_1794376095258_xo5hwi6 of #502: 70.4% + 1.6% gives Rina, Grace
  // and Vivian 576 ATK and 468 DEF
  it('reaches its caps at 72% PEN Ratio and never exceeds them', () => {
    expectGains(6, { initialPen_: 0.694 }, { atk: 568, def: 461.5 })
    expectGains(6, { initialPen_: 0.704 }, { atk: 576, def: 468 })
    expectGains(6, { initialPen_: 0.884 }, { atk: 576, def: 468 })
  })

  it('never lowers ATK or DEF', () => {
    expectGains(6, { combatPen_: -0.5 }, { atk: 0, def: 0 })
  })

  // Core F: 25% of her PEN Ratio + 12%, up to 30%. 3.4 HakushinData c89ce79,
  // character/1211.json:1558
  it.each([
    { initialPen_: 0.4, base: 0.22, awakened: 0.224 },
    { initialPen_: 0.704, base: 0.296, awakened: 0.3 },
    { initialPen_: 0.884, base: 0.3, awakened: 0.3 },
  ])(
    'feeds the Core Passive of teammates at $initialPen_ initial PEN Ratio',
    ({ initialPen_, base, awakened }) => {
      for (const [potential, shared] of [
        [1, base],
        [6, awakened],
      ]) {
        const rina = rinaSquad(potential, { initialPen_ })
        for (const mate of members.slice(1))
          expect(
            rina.final(mate, 'pen_') - rina.initial(mate, 'pen_'),
            mate
          ).toBeCloseTo(shared, 8)
        // The Core Passive does not cover Rina
        expect(rina.final(key, 'pen_')).toBeCloseTo(
          initialPen_ + (potential === 6 ? 0.016 : 0),
          8
        )
      }
    }
  )
})

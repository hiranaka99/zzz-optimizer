import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Promeia'

/** Promeia's Attribute Anomaly and Disorder damage at `anomMas` initial Anomaly Mastery */
function damage(anomMas: number, member: Omit<SquadMember, 'key'> = {}) {
  const s = squad([
    {
      ...member,
      key,
      stats: [
        // Core F has 148 (character/1541.json Stats.ElementAbnormalPower, 112 + 36)
        ownBuff.initial.anomMas.add(anomMas - 148),
        ...(member.stats ?? []),
      ],
    },
  ])
  expect(s.initial(key, 'anomMas')).toBeCloseTo(anomMas)
  return {
    anomaly: s.formula(key, 'anomalyDmgInst'),
    disorder: s.formula(key, 'disorderDmgInst_ice'),
  }
}

/** How much more damage `a` deals than `b` */
function ratios(a: ReturnType<typeof damage>, b: ReturnType<typeof damage>) {
  expect(b.anomaly).toBeGreaterThan(0)
  expect(b.disorder).toBeGreaterThan(0)
  return [a.anomaly / b.anomaly, a.disorder / b.disorder]
}

// ZZZ 3.4 Core Passive: Thief of Flames, HakushinData c89ce79,
// character/1541.json#L1623. "If Promeia's initial Anomaly Mastery exceeds 150,
// each additional point increases her Anomaly Proficiency by 1.5". Damage is
// proportional to AP, and base AP is 114 (Stats.ElementMystery).
describe('Promeia — AP from initial Anomaly Mastery', () => {
  it.each([
    [120, 114],
    [150, 114],
    [151, 115.5],
    [160.5, 129.75],
    [250, 264],
  ])(
    'at %f initial Anomaly Mastery deals the damage of %f AP',
    (anomMas, ap) => {
      for (const ratio of ratios(damage(anomMas), damage(148)))
        expect(ratio).toBeCloseTo(ap / 114, 8)
    }
  )
  it.each([120, 160])(
    'ignores Anomaly Mastery gained in combat at %i initial Anomaly Mastery',
    (anomMas) => {
      const stats = [ownBuff.combat.anomMas.add(100)]
      for (const ratio of ratios(damage(anomMas, { stats }), damage(anomMas)))
        expect(ratio).toBeCloseTo(1, 8)
    }
  )
})

// ZZZ 3.4 Mindscape 2: Faltering Conviction, HakushinData c89ce79,
// character/1541.json#L1733. "Promeia's Anomaly Proficiency increases by 40."
describe('Promeia — AP from Mindscape 2', () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 40],
    [5, 40],
  ])('at M%i adds %i AP', (mindscape, bonus) => {
    for (const ratio of ratios(damage(148, { mindscape }), damage(148)))
      expect(ratio).toBeCloseTo((114 + bonus) / 114, 8)
    // At 160 the Core Passive gives 15 AP, and M2 adds to it
    for (const ratio of ratios(damage(160, { mindscape }), damage(148)))
      expect(ratio).toBeCloseTo((114 + 15 + bonus) / 114, 8)
  })
})

it('ignores the removed placeholder settings', () => {
  const savedBuild = (conds?: Record<string, number>) =>
    squad([{ key, mindscape: 6, conds }, { key: 'Anby' }])
  const plain = savedBuild()
  const old = savedBuild({
    boolConditional: 1,
    listConditional: 1,
    numConditional: 2,
  })
  for (const member of [key, 'Anby'] as const) {
    expect(plain.formula(member, 'standardDmgInst')).toBeGreaterThan(0)
    expect(old.formula(member, 'standardDmgInst')).toBeCloseTo(
      plain.formula(member, 'standardDmgInst'),
      8
    )
  }
})

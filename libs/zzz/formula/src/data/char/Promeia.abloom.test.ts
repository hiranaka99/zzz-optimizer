import { allStats } from '@genshin-optimizer/zzz/stats'
import { conditionalEntries, own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squadCalculator } from './testSquad'

const key = 'Promeia'

/** Promeia at `anomMas` initial Anomaly Mastery */
const promeia = (anomMas: number, combat = 0): SquadMember => ({
  key,
  stats: [
    // Core F has 148 (character/1541.json Stats.ElementAbnormalPower, 112 + 36)
    ownBuff.initial.anomMas.add(anomMas - 148),
    ownBuff.combat.anomMas.add(combat),
  ],
})

/** Vivian's Featherbloom turns each squad member's Anomaly into an Abloom */
function featherbloom(anomMas: number, combat = 0) {
  const calc = squadCalculator([
    promeia(anomMas, combat),
    { key: 'Vivian', conds: { abloom: 1 } },
    // 50% other DMG Bonus
    { key: 'Piper', stats: [ownBuff.combat.common_dmg_.add(0.5)] },
  ])
  return (member: 'Promeia' | 'Vivian' | 'Piper', name: string) => {
    const damage = listedTargetValue(calc, member, name)
    expect(damage).toBeGreaterThan(0)
    return damage
  }
}

// ZZZ 3.4 Core Passive: Thief of Flames, HakushinData c89ce79,
// character/1541.json#L1623. Each point of initial Anomaly Mastery over 150
// also raises the squad's Abloom DMG by 0.35%.
describe('Promeia — squad Abloom bonus from initial Anomaly Mastery', () => {
  it.each([
    [120, 1],
    [150, 1],
    [151, 1.0035],
    [160.5, 1.03675],
    [250, 1.35],
  ])(
    'at %f initial Anomaly Mastery multiplies a teammate’s Abloom by %f',
    (anomMas, bonus) => {
      expect(
        featherbloom(anomMas)('Piper', 'abloomDmgInst') /
          featherbloom(148)('Piper', 'abloomDmgInst')
      ).toBeCloseTo(bonus, 8)
    }
  )

  // Vivian's Additional Ability raises Corruption, and so its Abloom, by 12%
  // (3.4 char_Vivian_gen.json:287). It is the same kind of multiplier.
  it('adds to other bonuses of the same multiplier', () => {
    expect(
      featherbloom(250)('Vivian', 'abloomDmgInst') /
        featherbloom(148)('Vivian', 'abloomDmgInst')
    ).toBeCloseTo((1.12 + 0.35) / 1.12, 8)
  })

  it('covers Promeia’s own Abloom, on top of the higher AP', () => {
    // 114 AP at Core F, and 1.5 more per point
    expect(
      featherbloom(250)(key, 'abloomDmgInst') /
        featherbloom(148)(key, 'abloomDmgInst')
    ).toBeCloseTo((264 / 114) * 1.35, 8)
  })

  it('ignores Anomaly Mastery gained in combat', () => {
    for (const anomMas of [120, 160])
      expect(featherbloom(anomMas, 100)('Piper', 'abloomDmgInst')).toBeCloseTo(
        featherbloom(anomMas)('Piper', 'abloomDmgInst'),
        6
      )
  })

  it('leaves teammates’ Attribute Anomaly, Disorder and direct damage alone', () => {
    const base = featherbloom(148)
    const hit = featherbloom(250)
    for (const [member, name] of [
      ['Vivian', 'anomalyDmgInst'],
      ['Vivian', 'disorderDmgInst_ether'],
      ['Vivian', 'standardDmgInst'],
      ['Piper', 'anomalyDmgInst'],
      ['Piper', 'disorderDmgInst_physical'],
      ['Piper', 'standardDmgInst'],
    ] as const)
      expect(hit(member, name), `${member} ${name}`).toBe(base(member, name))
  })

  it('lists the bonus on each member', () => {
    const calc = squadCalculator([promeia(250), { key: 'Piper' }])
    for (const member of [key, 'Piper'] as const) {
      const view = calc.withTag({ src: member, dst: member })
      const buff = view
        .listFormulas(own.listing.buffs)
        .find(({ tag }) => tag.name === 'core_abloom_buff_')!
      expect(view.compute(buff).val, member).toBeCloseTo(0.35, 8)
    }
  })

  // Aria and Velina combine their own modifiers with the Anomaly of another
  // Agent in one hit, so each source checks that the bonus applies once.
  it.each([
    // Source of the Anomaly, AP bonus of the source
    ['Aria', 1],
    ['Promeia', 264 / 114],
  ] as const)(
    'multiplies Aria’s Perfect Pitch Abloom once with the Anomaly of %s',
    (source, ap) => {
      const abloom = (anomMas: number) =>
        listedTargetValue(
          squadCalculator([
            {
              key: 'Aria',
              conds: { abloomContributor: Number(allStats.char[source].id) },
            },
            promeia(anomMas),
          ]),
          'Aria',
          'perfectPitchAbloomDmg'
        )
      expect(abloom(148)).toBeGreaterThan(0)
      expect(abloom(150)).toBeCloseTo(abloom(148), 6)
      expect(abloom(250) / abloom(148)).toBeCloseTo(ap * 1.35, 8)
    }
  )

  it.each(['Velina', 'Roxy'] as const)(
    'multiplies Velina’s Wind Abloom once with the Windswept of %s',
    (source) => {
      const abloom = (anomMas: number) =>
        listedTargetValue(
          squadCalculator(
            [
              {
                key: 'Velina',
                conds: {
                  windAbloom: 1,
                  windContributor: Number(allStats.char[source].id),
                },
              },
              { key: 'Roxy' },
              promeia(anomMas),
            ],
            [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)]
          ),
          'Velina',
          'windAbloomDmg'
        )
      expect(abloom(148)).toBeGreaterThan(0)
      expect(abloom(150)).toBeCloseTo(abloom(148), 6)
      // Tea Party's 10% is the same kind of multiplier (3.4
      // char_Velina_gen.json:245–246)
      expect(abloom(250) / abloom(148)).toBeCloseTo((1.1 + 0.35) / 1.1, 8)
    }
  )
})

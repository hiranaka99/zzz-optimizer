import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { conditionalEntries, discTagMapNodeEntries, ownBuff } from '../..'
import {
  characterId,
  defGain,
  windswept,
} from '../directIgnore/testIgnoreTable'
import type { TagMapNodeEntries } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type CritMode, type SquadMember, squadCalculator } from './testSquad'

// Effects limited to `AbnormalDamage` hits cover Abloom, but not Disorder.
// Evidence: `libs/zzz/docs/abnormal-damage.md` (#449). Ode of Resurrected
// Wings has its own test, `odeOfResurrectedWings.test.ts`.

const damage = (
  members: SquadMember[],
  extra: TagMapNodeEntries = [],
  critMode: CritMode = 'nonCrit'
) => {
  const calc = squadCalculator(members, extra, critMode)
  return (key: CharacterKey, hit: string) => {
    const value = listedTargetValue(calc, key, hit)
    expect(value, hit).toBeGreaterThan(0)
    return value
  }
}

describe('Remielle’s M1 and M2', () => {
  const at = (mindscape: number) =>
    damage(
      [
        {
          key: 'Remielle',
          mindscape,
          conds: { phaseFlow: 1, prismatic: 1 },
        },
        { key: 'Vivian', conds: { abloom: 1 } },
        { key: 'Velina', conds: { windAbloom: 1 } },
      ],
      [windswept]
    )
  // Anby is a Stun Agent, so M2 reaches this Abloom through Aria alone
  const withAria = (mindscape: number) =>
    damage([
      {
        key: 'Remielle',
        mindscape,
        conds: { phaseFlow: 1, prismatic: 1 },
      },
      { key: 'Aria', conds: { abloomContributor: characterId('Anby') } },
      { key: 'Anby' },
    ])

  // M1 adds 10% to the other Anomaly DMG bonuses: Vivian's 12% on Corruption
  // and Velina's 10% on Windswept. M2 ignores 15% DEF.
  it.each([
    ['Vivian', 'anomalyDmgInst', 1.22 / 1.12],
    ['Vivian', 'coreAbloomDmg', 1.22 / 1.12],
    ['Velina', 'anomalyDmgInst', 1.2 / 1.1],
    ['Velina', 'windAbloomDmg', 1.2 / 1.1],
  ] as const)('raise %s’s %s', (key, hit, m1) => {
    expect(at(1)(key, hit) / at(0)(key, hit)).toBeCloseTo(m1, 8)
    expect(at(2)(key, hit) / at(1)(key, hit)).toBeCloseTo(defGain(0.15), 8)
  })

  it('raise Aria’s Perfect Pitch Abloom on a Stun Agent’s Anomaly', () => {
    const hit = ['Aria', 'perfectPitchAbloomDmg'] as const
    expect(withAria(1)(...hit) / withAria(0)(...hit)).toBeCloseTo(1.1, 8)
    expect(withAria(2)(...hit) / withAria(1)(...hit)).toBeCloseTo(
      defGain(0.15),
      8
    )
  })

  it('leave Disorder alone', () => {
    const hit = ['Vivian', 'disorderDmgInst_ether'] as const
    expect(at(1)(...hit)).toBeCloseTo(at(0)(...hit), 6)
    expect(at(2)(...hit)).toBeCloseTo(at(0)(...hit), 6)
  })
})

// The other modelled effects with the same filter raise an Abloom by as much
// as the Anomaly it comes from
describe('The same filter elsewhere', () => {
  const vivian = { key: 'Vivian', conds: { abloom: 1 } } as const
  const notes = 'NotesFromTheChained'
  it.each<[string, (on: number) => SquadMember[], CritMode?]>([
    [
      'Phoenix’s Sear CRIT',
      (sear) => [vivian, { key: 'Phoenix', conds: { sear } }],
      'crit',
    ],
    [
      'Vivian’s M1',
      (prophecy) => [
        { ...vivian, mindscape: 1, conds: { ...vivian.conds, prophecy } },
      ],
    ],
    [
      'Yuzuha’s Additional Ability',
      (tanuki_wish) => [
        vivian,
        {
          key: 'Yuzuha',
          stats: [ownBuff.initial.anomMas.add(200)],
          conds: { tanuki_wish },
        },
      ],
    ],
    [
      '4-piece Notes From the Chained',
      (triggersFreeze) => [
        {
          ...vivian,
          stats: [
            ...discTagMapNodeEntries({}, { [notes]: 4 }),
            conditionalEntries(
              notes,
              'Vivian',
              null
            )('triggersFreeze', triggersFreeze),
          ],
        },
      ],
    ],
  ])('%s raises Abloom', (_, members, critMode) => {
    const gain = (hit: string) =>
      damage(members(1), [], critMode)('Vivian', hit) /
      damage(members(0), [], critMode)('Vivian', hit)
    expect(gain('coreAbloomDmg')).toBeGreaterThan(1)
    expect(gain('coreAbloomDmg')).toBeCloseTo(gain('anomalyDmgInst'), 8)
  })
})

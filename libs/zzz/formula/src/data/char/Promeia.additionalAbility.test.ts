import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { defGain } from '../directIgnore/testIgnoreTable'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

type Settings = { exSpecialUsed?: number; presumptionOfGuilt?: number }

/** Promeia at M1 with `mates`, triggering the Abloom of everyone's Anomaly */
function promeiaSquad(mates: readonly CharacterKey[], conds: Settings) {
  return squadCalculator(
    [
      {
        key: 'Promeia',
        mindscape: 1,
        conds: { ...conds, hangingJudgmentAbloom: 1 },
      },
      ...mates.map((key) => ({ key })),
    ],
    [],
    'nonCrit'
  )
}

// ZZZ 3.4 Additional Ability: Vessel of Ice, HakushinData c89ce79,
// character/1541.json#L1623. "When another character in your squad is an Anomaly
// or Support character: when using an EX Special Attack, Promeia's Ice Anomaly
// Buildup Rate increases by 30% for 30s."
describe('Promeia — Additional Ability', () => {
  /** How much `conds` raise a member's hit */
  const gain = (
    mates: readonly CharacterKey[],
    conds: Settings,
    member: CharacterKey,
    hit: 'anomalyBuildupInst' | 'hangingJudgmentAbloomDmg'
  ) => {
    const value = (conds: Settings) =>
      listedTargetValue(promeiaSquad(mates, conds), member, hit)
    expect(value({})).toBeGreaterThan(0)
    return value(conds) / value({})
  }

  // An Anomaly Agent and a Support Agent. Ellen builds up Ice too.
  it.each(['Piper', 'AstraYao'] as const)(
    'with %s, raises only Promeia’s Ice Anomaly Buildup',
    (key) => {
      const mates = [key, 'Ellen'] as const
      const buildup = (member: CharacterKey) =>
        gain(mates, { exSpecialUsed: 1 }, member, 'anomalyBuildupInst')
      expect(buildup('Promeia')).toBeCloseTo(1.3, 8)
      expect(buildup('Ellen')).toBeCloseTo(1, 8)
      expect(buildup(key)).toBeCloseTo(1, 8)
      expect(
        gain(
          mates,
          { presumptionOfGuilt: 1 },
          'Promeia',
          'hangingJudgmentAbloomDmg'
        )
      ).toBeCloseTo(defGain(0.6), 8)
    }
  )

  it('does nothing without another Anomaly or Support Agent', () => {
    // Ellen is an Attack Agent and Lycaon a Stun Agent
    const mates = ['Ellen', 'Lycaon'] as const
    const conds = { exSpecialUsed: 1, presumptionOfGuilt: 1 }
    for (const member of ['Promeia', ...mates] as const)
      for (const hit of [
        'anomalyBuildupInst',
        'hangingJudgmentAbloomDmg',
      ] as const)
        expect(gain(mates, conds, member, hit), `${member} ${hit}`).toBeCloseTo(
          1,
          8
        )
  })
})

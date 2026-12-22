import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { defGain } from '../directIgnore/testIgnoreTable'
import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

/** Gives every member an Abloom of their own Anomaly */
const abloom = ownBuff.combat.anom_mv_mult_.addWithDmgType('abloom', 1)

type Settings = { exSpecialUsed?: number; presumptionOfGuilt?: number }

/** Promeia at M1 with `mates`, everyone able to deal Abloom */
function promeiaSquad(mates: readonly CharacterKey[], conds: Settings) {
  const members: SquadMember[] = [
    { key: 'Promeia', mindscape: 1, conds, stats: abloom },
    ...mates.map((key) => ({ key, stats: abloom })),
  ]
  return squad(members, [], 'nonCrit')
}

// ZZZ 3.4 Additional Ability: Vessel of Ice, HakushinData c89ce79,
// character/1541.json#L1623. "When another character in your squad is an Anomaly
// or Support character: when using an EX Special Attack, Promeia's Ice Anomaly
// Buildup Rate increases by 30% for 30s."
describe('Promeia â€” Additional Ability', () => {
  /** How much `conds` raise a member's hit */
  const gain = (
    mates: readonly CharacterKey[],
    conds: Settings,
    member: CharacterKey,
    hit: 'anomalyBuildupInst' | 'abloomDmgInst'
  ) => {
    const value = (conds: Settings) =>
      promeiaSquad(mates, conds).formula(member, hit as never)
    expect(value({})).toBeGreaterThan(0)
    return value(conds) / value({})
  }

  // An Anomaly Agent and a Support Agent. Ellen builds up Ice too.
  it.each(['Piper', 'AstraYao'] as const)(
    'raises only Promeia’s Ice Anomaly Buildup by 30%% with %s',
    (key) => {
      const mates = [key, 'Ellen'] as const
      const buildup = (member: CharacterKey) =>
        gain(mates, { exSpecialUsed: 1 }, member, 'anomalyBuildupInst')
      expect(buildup('Promeia')).toBeCloseTo(1.3, 8)
      expect(buildup('Ellen')).toBeCloseTo(1, 8)
      expect(buildup(key)).toBeCloseTo(1, 8)
      expect(
        gain(mates, { presumptionOfGuilt: 1 }, 'Promeia', 'abloomDmgInst')
      ).toBeCloseTo(defGain(0.6), 8)
    }
  )

  it('does nothing without another Anomaly or Support Agent', () => {
    // Ellen is an Attack Agent and Lycaon a Stun Agent
    const mates = ['Ellen', 'Lycaon'] as const
    const conds = { exSpecialUsed: 1, presumptionOfGuilt: 1 }
    for (const member of ['Promeia', ...mates] as const)
      for (const hit of ['anomalyBuildupInst', 'abloomDmgInst'] as const)
        expect(gain(mates, conds, member, hit), `${member} ${hit}`).toBeCloseTo(
          1,
          8
        )
  })
})

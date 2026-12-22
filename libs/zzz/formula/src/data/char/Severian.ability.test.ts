import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

// ZZZ 3.4 Additional Ability: Optimal Setup, char_Severian_gen.json. "When
// another character in your squad is a Support or Stun character, or shares the
// same faction: for every 1% CRIT Rate Severian has, his ATK increases by 8.5.
// This effect is capped at 100% CRIT Rate."
describe('Severian — Additional Ability', () => {
  /** Severian's CRIT Rate, and the ATK he gains from having `mates` */
  function ability(mates: readonly CharacterKey[], extraCrit = 0) {
    const severian: SquadMember = {
      key: 'Severian',
      stats: [ownBuff.initial.crit_.add(extraCrit)],
    }
    const withMates = squad([severian, ...mates.map((key) => ({ key }))])
    return {
      crit: withMates.final('Severian', 'crit_'),
      atk:
        withMates.final('Severian', 'atk') -
        squad([severian]).final('Severian', 'atk'),
    }
  }

  it.each([
    ['Support', 'Nicole'],
    ['Stun', 'Lycaon'],
    // Same faction, and neither Support nor Stun
    ['faction', 'ZhuYuan'],
    ['faction', 'Jane'],
    ['faction', 'Seth'],
    ['faction', 'Cissia'],
    // Stun and same faction: still applies once
    ['Stun and faction', 'Qingyi'],
  ] as const)('raises ATK by CRIT Rate with a %s teammate (%s)', (_, mate) => {
    const { crit, atk } = ability([mate])
    expect(crit).toBeGreaterThan(0)
    expect(crit).toBeLessThan(1)
    expect(atk).toBeCloseTo(8.5 * 100 * crit, 6)
  })

  it('caps at 100% CRIT Rate', () => {
    const { crit, atk } = ability(['ZhuYuan'], 1)
    expect(crit).toBeGreaterThan(1)
    expect(atk).toBeCloseTo(850, 6)
  })

  it('does nothing without a Support, Stun or same-faction teammate', () => {
    // Ellen is an Attack Agent and Piper an Anomaly Agent, of other factions
    expect(ability(['Ellen', 'Piper']).atk).toBeCloseTo(0, 6)
  })
})

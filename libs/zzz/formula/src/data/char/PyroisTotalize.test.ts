import { read } from '@genshin-optimizer/pando/engine'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemyDebuff,
  own,
  Pyrois,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const key = 'Pyrois'
const heavyHit = 'UltimateEternalImprisonment_0:standardDmg'

function squad(core: number, stunned: boolean) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        key,
        level: 60,
        promotion: 5,
        mindscape: 0,
        potential: 0,
        basic: 1,
        dodge: 1,
        special: 1,
        assist: 1,
        chain: 1,
        core,
      })
    ),
    own.common.critMode.add('nonCrit'),
    // Keep the ordinary Stun DMG Multiplier neutral to isolate Totalize.
    enemyDebuff.common.stun_.add(1),
    enemyDebuff.common.unstun_.add(1),
    conditionalEntries('enemy', key, null)('isStunned', Number(stunned)),
  ]).withTag({ src: key, dst: key })
  return {
    atk: calc.compute(own.final.atk).val,
    formula: (name: keyof typeof Pyrois.formulas) =>
      calc.compute(read(Pyrois.formulas[name].tag, undefined)).val,
  }
}

describe('Pyrois Totalize', () => {
  it.each([
    [0, 11.25],
    [3, 16.86],
    [6, 22.5],
  ])(
    'at Core %i adds %f × ATK only to Eternal Imprisonment DMG against a Stunned enemy',
    (core, bonus) => {
      const normal = squad(core, false)
      const stunned = squad(core, true)
      // Eternal Imprisonment at skill level 1 deals 997% ATK before Totalize.
      expect(normal.formula(heavyHit) / normal.atk).toBeCloseTo(9.97)
      expect(stunned.formula(heavyHit) / stunned.atk).toBeCloseTo(9.97 + bonus)

      for (const hit of [
        'UltimateUnboundSwordstorm_0:standardDmg',
        'BasicAttackCelestialLight_3:standardDmg',
        'UltimateEternalImprisonment_0:dazeBuildup',
        'UltimateEternalImprisonment_0:anomBuildup',
      ] as const)
        expect(stunned.formula(hit), hit).toEqual(normal.formula(hit))
    }
  )
})

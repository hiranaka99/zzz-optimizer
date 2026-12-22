import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad } from './testSquad'

const key = 'Grace'
const shock = 'anomalyDmgInst'

/** Grace with `exSpecialHit` stacks and her mates: a hit's DMG as its owner lists it */
function squadDmg(
  mates: SquadMember[],
  exSpecialHit: number,
  { conds, ...grace }: Omit<SquadMember, 'key'> = {}
) {
  const { calc } = squad([
    { key, ...grace, conds: { ...conds, exSpecialHit } },
    ...mates,
  ])
  return (owner: CharacterKey, hit: string) =>
    listedTargetValue(calc, owner, hit)
}

// ZZZ 3.4, HakushinData c89ce79, character/1181.json:1384 and 1482: "increased
// by 18%, stacking up to 2 times". Combat logs in #481 show it on Grace's and
// Harumasa's Shock and on Shock Abloom.
describe('Grace’s Additional Ability', () => {
  describe.each([
    [1, 1.18],
    [2, 1.36],
  ])('at %i stacks', (stacks, multiplier) => {
    it('multiplies the Shock of the whole squad', () => {
      const off = squadDmg([{ key: 'Harumasa' }], 0)
      const on = squadDmg([{ key: 'Harumasa' }], stacks)
      for (const owner of [key, 'Harumasa'] as const)
        expect(on(owner, shock) / off(owner, shock), owner).toBeCloseTo(
          multiplier,
          8
        )
    })

    it('is separate from the DMG Bonus Multiplier', () => {
      const stats = [ownBuff.combat.dmg_.electric.add(0.5)]
      const base = squadDmg([{ key: 'Harumasa' }], 0)
      const both = squadDmg([{ key: 'Harumasa' }], stacks, { stats })
      expect(both(key, shock) / base(key, shock)).toBeCloseTo(
        1.5 * multiplier,
        8
      )
    })

    it('multiplies Abloom from Shock, whoever triggers it', () => {
      const mates: SquadMember[] = [
        { key: 'Harumasa' },
        { key: 'Vivian', conds: { abloom: 1 } },
      ]
      const grace = { potential: 1, conds: { abloom: 1 } }
      const off = squadDmg(mates, 0, grace)
      const on = squadDmg(mates, stacks, grace)
      for (const hit of ['grenadeAbloomDmg', 'coreAbloomDmg']) {
        for (const owner of [key, 'Harumasa'] as const)
          expect(
            on(owner, hit) / off(owner, hit),
            `${owner} ${hit}`
          ).toBeCloseTo(multiplier, 8)
        // Abloom from Vivian's Corruption isn't Shock DMG
        expect(on('Vivian', hit), hit).toBe(off('Vivian', hit))
      }
    })

    // The debuff has its own branch for the Catalysis (Vortex) group:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L138-L162
    // Two stacks are inferred, not measured. See `ability_shock_dmg_`.
    it('multiplies Vortex from Shock', () => {
      const hit = 'vortexDmgInst_electric'
      // Koleda is from Grace's faction
      const mates: SquadMember[] = [{ key: 'Roxy' }, { key: 'Koleda' }]
      const off = squadDmg(mates, 0)
      const on = squadDmg(mates, stacks)
      for (const owner of [key, 'Roxy'] as const)
        expect(on(owner, hit) / off(owner, hit), owner).toBeCloseTo(
          multiplier,
          8
        )
    })
  })

  // Its hit check lists only the Electric and Overload groups, not Disorder:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L186-L214
  // Vivian's lists Disorder by name:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_MathSkill.json#L36-L43
  it('leaves Disorder and other Anomalies alone', () => {
    const mates: SquadMember[] = [{ key: 'Harumasa' }, { key: 'Piper' }]
    const off = squadDmg(mates, 0)
    const on = squadDmg(mates, 2)
    for (const [owner, hit] of [
      [key, 'disorderDmgInst_electric'],
      ['Harumasa', 'disorderDmgInst_electric'],
      ['Piper', shock],
    ] as const) {
      expect(off(owner, hit), `${owner} ${hit}`).toBeGreaterThan(0)
      expect(on(owner, hit), `${owner} ${hit}`).toBe(off(owner, hit))
    }
  })

  // character/1181.json:1384 (Potential Lv. 0) needs another Electric Agent or
  // one from Belobog. 1482 (Lv. 1+) also accepts an Anomaly Agent.
  it.each<[number, CharacterKey, boolean]>([
    [0, 'Piper', false], // Physical Anomaly
    [0, 'Harumasa', true], // Electric Attack
    [0, 'Yanagi', true], // Electric Anomaly
    [0, 'Koleda', true], // Belobog
    [0, 'Ellen', false], // none of them
    [1, 'Piper', true],
    [1, 'Harumasa', true],
    [1, 'Yanagi', true],
    [1, 'Koleda', true],
    [1, 'Ellen', false],
  ])('at Potential Lv. %i with %s is active: %s', (potential, mate, active) => {
    const off = squadDmg([{ key: mate }], 0, { potential })
    const on = squadDmg([{ key: mate }], 2, { potential })
    expect(on(key, shock) / off(key, shock)).toBeCloseTo(active ? 1.36 : 1, 8)
  })

  it('counts a second Anomaly Agent only from Potential Lv. 1', () => {
    const mates: SquadMember[] = [{ key: 'Piper' }, { key: 'Vivian' }]
    const gain = (potential: number) =>
      squadDmg(mates, 2, { potential })(key, shock) /
      squadDmg(mates, 0, { potential })(key, shock)
    expect(gain(0)).toBeCloseTo(1, 8)
    expect(gain(1)).toBeCloseTo(1.36, 8)
  })
})

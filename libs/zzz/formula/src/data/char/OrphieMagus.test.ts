import { defGain, fireRes, resGain } from '../directIgnore/testIgnoreTable'
import { formulas } from '../testFormulas'
import type { DamageType } from '../util'
import { enemyDebuff, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'OrphieMagus'

type Hit = keyof (typeof formulas)[typeof key] & string

// Hit 0 is the main hit, hit 1 the "Extended Duration Total" (skill 1301016)
const ultimate: Hit[] = [
  'UltimateDanceWithFire_0:standardDmg',
  'UltimateDanceWithFire_1:standardDmg',
]
const chain: Hit = 'ChainAttackOverheatedBarrel_0:standardDmg'
const heatCharge: Hit = 'EXSpecialAttackHeatCharge_0:standardDmg'
const special: Hit = 'SpecialAttackBlazingChamber_0:standardDmg'

/** Hits are never a CRIT, so squad CRIT buffs don't show up in the ratios */
const hit = (
  name: Hit,
  build: Omit<SquadMember, 'key'> = {},
  mates: SquadMember[] = [],
  extra: Parameters<typeof squad>[1] = []
) => squad([{ key, ...build }, ...mates], extra, 'nonCrit').formula(key, name)

const dmgBonus = (type: DamageType) => ({
  stats: ownBuff.combat.dmg_.addWithDmgType(type, 0.5),
})

// ZZZ 3.4, HakushinData c89ce79, character/1301.json:1759. At Core F, her
// Aftershock DMG increases by 85%, and Ultimate: Dance With Fire counts as
// Aftershock DMG. So every bonus below adds to 1.85.
describe('Orphie & Magus Ultimate: Dance With Fire', () => {
  it.each(ultimate)('counts %s as Ultimate and Aftershock DMG', (name) => {
    const base = hit(name)
    expect(base).toBeGreaterThan(0)
    expect(hit(name, dmgBonus('ult')) / base).toBeCloseTo(2.35 / 1.85)
    expect(hit(name, dmgBonus('aftershock')) / base).toBeCloseTo(2.35 / 1.85)
    expect(hit(name, dmgBonus('chain')) / base).toBeCloseTo(1)
  })

  it('leaves the Chain Attack as Chain Attack DMG', () => {
    const base = hit(chain)
    expect(hit(chain, dmgBonus('chain')) / base).toBeCloseTo(2.35 / 1.85)
    expect(hit(chain, dmgBonus('ult')) / base).toBeCloseTo(1)
  })

  // Tiger's Roar gives 20% Chain Attack and 40% Ultimate DMG at Core F
  // (character/1391.json:1661)
  it.each([
    [ultimate[0], 0.4],
    [ultimate[1], 0.4],
    [chain, 0.2],
  ] as const)("gives %s +%d DMG from Ju Fufu's Tiger's Roar", (name, dmg_) => {
    const withFufu = (tigers_roar: number) =>
      hit(name, {}, [{ key: 'JuFufu', conds: { tigers_roar } }])
    expect(withFufu(1) / withFufu(0)).toBeCloseTo((1.85 + dmg_) / 1.85)
  })

  // Same file, 1760: 25% DEF ignore on Aftershocks with Zeroed In, next to a
  // Stun or Support character
  it.each([
    [ultimate[0], defGain(0.25)],
    [ultimate[1], defGain(0.25)],
    [special, 1],
  ])('gives %s the DEF ignore of Aftershocks', (name, ratio) => {
    // Anby has the Stun specialty, and Ellen neither that nor Support
    const withMate = (mate: 'Anby' | 'Ellen') =>
      hit(name, { conds: { zeroedIn: 1 } }, [{ key: mate }])
    expect(withMate('Anby') / withMate('Ellen')).toBeCloseTo(ratio)
  })

  // Same file, 1797: Heat Charge and Ultimate DMG increases by 40%
  it.each([
    [ultimate[0], 2.25 / 1.85],
    [ultimate[1], 2.25 / 1.85],
    [heatCharge, 2.25 / 1.85],
    [chain, 1],
  ])('gives %s the M4 bonus, added to other DMG Bonus', (name, ratio) => {
    // Both have the M3 skill levels
    expect(
      hit(name, { mindscape: 4 }) / hit(name, { mindscape: 3 })
    ).toBeCloseTo(ratio)
  })
})

// Same file, 284 and 310: AttributeInfliction is 0 for the 1st Basic Attack hit
// and 2867 for the 2nd, so the 2nd is inferred to be Fire. It is 0 for the Dash
// Attack too (635), which deals Physical DMG (608).
describe('Orphie & Magus hit attributes', () => {
  it.each([
    ['BasicAttackHighPressureFlamethrower_0', 'physical', 'fire'],
    ['BasicAttackHighPressureFlamethrower_1', 'fire', 'physical'],
    ['DashAttackRushCommand_0', 'physical', 'fire'],
  ] as const)('deals %s as %s DMG', (name, attribute, other) => {
    const dmg: Hit = `${name}:standardDmg`
    const base = hit(dmg)
    const withBonus = (attr: 'physical' | 'fire') =>
      hit(dmg, { stats: [ownBuff.combat.dmg_[attr].add(0.5)] })
    const withResRed = (attr: 'physical' | 'fire') =>
      hit(dmg, {}, [], [enemyDebuff.common.resRed_[attr].add(0.2)])
    expect(base).toBeGreaterThan(0)
    expect(withBonus(attribute) / base).toBeCloseTo(1.5)
    expect(withBonus(other) / base).toBeCloseTo(1)
    expect(withResRed(attribute) / base).toBeCloseTo(
      resGain(0.2, attribute === 'fire' ? fireRes : 0)
    )
    expect(withResRed(other) / base).toBeCloseTo(1)
  })

  it('builds up Fire Anomaly with the 2nd Basic Attack hit', () => {
    const buildup = 'BasicAttackHighPressureFlamethrower_1:anomBuildup'
    const withBonus = (attr: 'physical' | 'fire') =>
      hit(buildup, { stats: [ownBuff.combat.anomBuildup_[attr].add(0.5)] })
    expect(formulas[key][buildup].tag.attribute).toBe('fire')
    expect(hit(buildup)).toBeGreaterThan(0)
    expect(withBonus('fire') / hit(buildup)).toBeCloseTo(1.5)
    expect(withBonus('physical') / hit(buildup)).toBeCloseTo(1)
  })
})

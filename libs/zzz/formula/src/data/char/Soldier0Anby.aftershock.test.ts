import type { formulas } from '../testFormulas'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Soldier0Anby'

type Hit = keyof (typeof formulas)[typeof key] & string

// ZZZ 3.4, HakushinData c89ce79, character/1381.json. Special Attack: Azure
// Flash "will consume 1 stack of White Thunder to trigger an Aftershock", Thunder
// Smite "is considered Aftershock DMG" and Azure Flash - Boundary "counts as an
// Aftershock". Skill 1381007 (hit 0 of Azure Flash) is White Thunder, and hit 1
// is the dash.
const aftershocks: Hit[] = [
  'SpecialAttackAzureFlash_0:standardDmg',
  'SpecialAttackThunderSmite_0:standardDmg',
  'SpecialAttackAzureFlashBoundary_0:standardDmg',
]
const dash: Hit = 'SpecialAttackAzureFlash_1:standardDmg'

describe('Soldier 0 - Anby Special Attack Aftershocks', () => {
  /** Alone, so without her Additional Ability, and with every hit a CRIT */
  const hit = (name: Hit, markedWithSilverStar: number, aftershock_dmg_ = 0) =>
    squad(
      [
        {
          key,
          potential: 1,
          conds: { markedWithSilverStar },
          stats: ownBuff.combat.dmg_.addWithDmgType(
            'aftershock',
            aftershock_dmg_
          ),
        },
      ],
      [],
      'crit'
    ).formula(key, name)

  // The enemy takes 25% more DMG from her at Core F, so +50% is 1.75 / 1.25
  it.each(aftershocks)('raises %s by a +50% Aftershock DMG Bonus', (name) => {
    expect(hit(name, 1)).toBeGreaterThan(0)
    expect(hit(name, 1, 0.5) / hit(name, 1)).toBeCloseTo(1.75 / 1.25)
  })

  it('leaves the dash without the Aftershock DMG Bonus', () => {
    expect(hit(dash, 1)).toBeGreaterThan(0)
    expect(hit(dash, 1, 0.5) / hit(dash, 1)).toBeCloseTo(1)
  })

  // Silver Star shares 30% of her 50% CRIT DMG at Core F, and 5% more from
  // Potential Lv. 1
  it.each(aftershocks)('adds the Silver Star CRIT DMG share to %s', (name) => {
    expect(hit(name, 1) / hit(name, 0)).toBeCloseTo((1.25 * 1.675) / 1.5)
  })

  it('leaves the dash without the Silver Star CRIT DMG share', () => {
    expect(hit(dash, 1) / hit(dash, 0)).toBeCloseTo(1.25)
  })
})

// Same file: Additional Ability: Voltage Surge gives 25%, and the Potential
// replaces it with 34% from entry 138101 (Lv. 2). Entry 138100 (Lv. 1) has none.
describe('Soldier 0 - Anby squad Aftershock DMG Bonus', () => {
  it.each([
    { potential: 0, dmg_: 0.25 },
    { potential: 1, dmg_: 0.25 },
    { potential: 2, dmg_: 0.34 },
    { potential: 3, dmg_: 0.38 },
    { potential: 4, dmg_: 0.42 },
    { potential: 5, dmg_: 0.46 },
    { potential: 6, dmg_: 0.5 },
  ])('is $dmg_ at Potential Lv. $potential', ({ potential, dmg_ }) => {
    // Trigger has the Stun specialty, which her Additional Ability needs
    const triggerAftershock = (markedWithSilverStar: number) =>
      squad(
        [
          { key, potential, conds: { markedWithSilverStar } },
          { key: 'Trigger' },
        ],
        [],
        'nonCrit'
      ).formula('Trigger', 'BasicAttackHarmonizingShot_0:standardDmg')
    expect(triggerAftershock(1) / triggerAftershock(0)).toBeCloseTo(1 + dmg_)
  })
})

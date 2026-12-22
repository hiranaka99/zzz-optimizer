import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { own, ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Lighter'

// The Core Passive raises Impact by 2% per 10 Morale consumed, up to 20%, at
// Core F, and base Impact is 119 before Core Skill Enhancements (HakushinData
// c89ce79, character/1161.json:2040 and 55). The game multiplies the Morale
// consumed without flooring it, then clamps the result:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_UniqueSkill.json#L533-L555
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L6122-L6132
it.each([
  { core: 6, morale_consumed: 0, impact: 137 },
  { core: 6, morale_consumed: 10, impact: 139.74 },
  { core: 6, morale_consumed: 15, impact: 141.11 },
  { core: 6, morale_consumed: 50, impact: 150.7 },
  { core: 6, morale_consumed: 100, impact: 164.4 },
  // Past the input's 100 maximum, to exercise the cap
  { core: 6, morale_consumed: 110, impact: 164.4 },
  // No Core Skill Enhancement: 119 Impact, 1% per 10 Morale up to 10%
  { core: 0, morale_consumed: 50, impact: 124.95 },
  { core: 0, morale_consumed: 100, impact: 130.9 },
])(
  'has $impact Impact after consuming $morale_consumed Morale at Core $core',
  ({ core, morale_consumed, impact }) => {
    const lighter = squad([{ key, core, conds: { morale_consumed } }])
    expect(lighter.final(key, 'impact')).toBeCloseTo(impact, 6)
  }
)

/** The Ice and Fire DMG Bonus that `ally` gets from Lighter's Elation stacks */
function elationDmg_(
  ally: CharacterKey,
  {
    impact,
    elation,
    mindscape = 0,
  }: Record<'impact' | 'elation', number> & {
    mindscape?: number
  }
) {
  const dmg_ = (stacks: number) => {
    const { calc, final } = squad([
      {
        key,
        mindscape,
        // 137 base Impact at Core F
        stats: [ownBuff.initial.impact.add(impact - 137)],
        conds: { elation: stacks },
      },
      { key: ally },
    ])
    expect(final(key, 'impact')).toBeCloseTo(impact, 6)
    const view = calc.withTag({ src: ally, dst: ally })
    return {
      ice: view.compute(own.final.dmg_.ice).val,
      fire: view.compute(own.final.dmg_.fire).val,
    }
  }
  const [on, off] = [dmg_(elation), dmg_(0)]
  return {
    ice: Number((on.ice - off.ice).toFixed(8)),
    fire: Number((on.fire - off.fire).toFixed(8)),
  }
}

// Each Elation stack gives 1.25% Ice and Fire DMG, plus 0.25% per 10 Impact
// above 170, up to 75% at 20 stacks. Mindscape 2 multiplies this by 1.2
// (HakushinData c89ce79, character/1161.json:2041 and 2066). The game clamps
// each stack to 3.75%, or 4.5% with Mindscape 2, then stacks it up to 20 times:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_MathSkill.json#L56-L205
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L6141-L6148
it.each([
  // Below the Impact threshold and in the linear region
  { mindscape: 0, impact: 137, elation: 10, dmg_: 0.125 },
  { mindscape: 0, impact: 170, elation: 10, dmg_: 0.125 },
  { mindscape: 0, impact: 210, elation: 10, dmg_: 0.225 },
  { mindscape: 0, impact: 215, elation: 10, dmg_: 0.2375 },
  { mindscape: 2, impact: 210, elation: 10, dmg_: 0.27 },
  // At and above the 270 Impact that reaches the cap
  { mindscape: 0, impact: 270, elation: 10, dmg_: 0.375 },
  { mindscape: 0, impact: 350, elation: 1, dmg_: 0.0375 },
  { mindscape: 0, impact: 350, elation: 10, dmg_: 0.375 },
  { mindscape: 0, impact: 537, elation: 15, dmg_: 0.5625 },
  { mindscape: 0, impact: 350, elation: 20, dmg_: 0.75 },
  { mindscape: 1, impact: 350, elation: 10, dmg_: 0.375 },
  { mindscape: 2, impact: 350, elation: 10, dmg_: 0.45 },
  { mindscape: 2, impact: 350, elation: 20, dmg_: 0.9 },
])(
  'gives the squad $dmg_ Ice and Fire DMG from $elation Elation at $impact Impact and M$mindscape',
  ({ dmg_, ...lighter }) => {
    expect(elationDmg_('Ellen', lighter)).toEqual({ ice: dmg_, fire: dmg_ })
  }
)

it('needs an Attack or Sons of Calydon squadmate for the Elation bonus', () => {
  const lighter = { impact: 350, elation: 10 }
  // Caesar is a Sons of Calydon Defense agent; Lycaon shares neither condition.
  expect(elationDmg_('Caesar', lighter)).toEqual({ ice: 0.375, fire: 0.375 })
  expect(elationDmg_('Lycaon', lighter)).toEqual({ ice: 0, fire: 0 })
})

import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { expect, it } from 'vitest'
import { conditionalEntries, enemy, own } from '../..'
import { neutralEnemy, squadCalculator } from './testSquad'

function squad(
  contributor: CharacterKey,
  {
    core = 6,
    spend = false,
    windFirst = false,
    mindscape = 0,
    owner,
    elapsed = 0,
    fireRes = 0,
  }: {
    core?: number
    spend?: boolean
    windFirst?: boolean
    mindscape?: number
    owner?: 'Velina' | 'Roxy'
    elapsed?: number
    fireRes?: number
  } = {}
) {
  const mate = { level: 1, promotion: 0, core: 0, skills: 1 }
  const calc = squadCalculator(
    [
      {
        key: 'Velina',
        core,
        mindscape,
        skills: 1,
        conds: {
          ...(spend && { spendWindbite: 1 }),
          ...(owner && { vortexOwner: Number(getCharacterMeta(owner).id) }),
        },
      },
      { key: contributor, ...mate },
      ...(owner ? [{ key: 'Roxy' as const, ...mate }] : []),
    ],
    [
      enemy.common.res_.fire.add(fireRes),
      conditionalEntries('anomaly', 'Velina', null)('anomTimePassed', elapsed),
      conditionalEntries(
        'anomaly',
        contributor,
        null
      )('vortexWindsweptFirst', +windFirst),
    ],
    'nonCrit',
    neutralEnemy
  )
  const formula = (key: CharacterKey, name: string) =>
    calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === name)!
  return Object.assign(
    (key: CharacterKey, name: string) =>
      calc.withTag({ src: key, dst: key }).compute(formula(key, name)).val,
    {
      // Detached the way Optimize compiles a target.
      optimized(key: CharacterKey, name: string) {
        const [target] = detach(
          [read({ ...formula(key, name).tag, src: key, dst: key })],
          calc,
          () => undefined
        )
        return calc.compute(target).val
      },
    }
  )
}

// CNPRODWin3.4.0 rev 21230404, #141. Soldier 11's level 1 ATK and AP
// come from stats/Data/Characters/Soldier11.json. No DEF, RES or Tea Party.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L17598-L17729
it('adds the Windbite multiplier from Velina’s Core to both Fire Vortex listings only', () => {
  for (const [core, multiplier] of [
    19.9, 20, 20.1, 20.2, 20.3, 20.4, 20.5,
  ].entries()) {
    const ordinary = squad('Soldier11', { core })
    const spent = squad('Soldier11', { core, spend: true })
    for (const key of ['Velina', 'Soldier11'] as const) {
      expect(ordinary(key, 'vortexDmgInst_fire')).toBeCloseTo(
        128 * 0.93 * 19,
        8
      )
      expect(spent(key, 'vortexDmgInst_fire')).toBeCloseTo(
        128 * 0.93 * multiplier,
        8
      )
    }
    expect(spent('Soldier11', 'disorderDmgInst_fire')).toBe(
      ordinary('Soldier11', 'disorderDmgInst_fire')
    )
  }
})

// #141 full-duration examples. Level 1, no DEF. ATK × AP/100 from the 3.4 generated
// stats/Data/Characters files, with Tea Party separate from the multiplier.
// https://upload-os-bbs.hoyolab.com/upload/2026/06/16/306023932/bdb5237a85e11276d30e601dcc5f420f_2862057778100771986.png
it.each([
  ['Soldier11', 'fire', 128 * 0.93, 1, 19, 20.5],
  ['Anby', 'electric', 95 * 0.93, 1, 19, 20.5],
  ['Nicole', 'ether', 93 * 0.93, 1, 19, 20.5],
  ['Piper', 'physical', 109 * 1.18, 1.1, 8.75, 10.25],
  ['Soukaku', 'ice', 96 * 0.96, 1, 13.75, 15.25],
  // Run D supports 15× for fresh Frost. Aged Frost was not measured.
  // https://github.com/hiranaka99/zzz-optimizer/issues/285#issuecomment-7867770969
  // #273: Miyabi triggered Frost Vortex while Velina was off field.
  // Spending two Windbite raised the displayed hit from 452,515 to 497,767.
  // https://github.com/hiranaka99/zzz-optimizer/issues/273#issuecomment-7890698770
  ['Miyabi', 'frost', 127 * 1.48, 1.1, 15, 16.5],
] as const)(
  'uses %s’s buildup and Velina’s Tea Party on both %s listings in either order',
  (contributor, attr, factor, tea, ordinary, spent) => {
    const target = `vortexDmgInst_${attr}`
    for (const windFirst of [true, false]) {
      for (const spend of [true, false]) {
        const damage = squad(contributor, { spend, windFirst })
        const expected = factor * tea * (spend ? spent : ordinary)
        if (contributor === 'Miyabi' && spend && windFirst)
          expect(damage.optimized(contributor, target)).toBeCloseTo(expected, 6)
        for (const key of ['Velina', contributor] as const) {
          expect(damage(key, target)).toBeCloseTo(expected, 8)
        }
      }
    }
  }
)

// Five seconds left vs fresh Burn: https://www.hoyolab.com/article/45484490
// 3.4 Velina_Talent_01, Velina_MathSkill and Velina_Talent_02. Synthetic
// 30% Fire RES isolates the 20-point ignore from the Anomaly DMG bonus.
it.each([
  // No Roxy, so Tea Party is inactive and Velina is inferred.
  [0, undefined, 0.7, 1],
  [1, undefined, 0.9, 1],
  [2, undefined, 0.9, 1],
  [0, 'Velina', 0.7, 1.1],
  [1, 'Velina', 0.9, 1.1],
  [2, 'Velina', 0.9, 1.25],
  [2, 'Roxy', 0.7, 1],
] as const)(
  'resolves M%i with owner %s on fresh and five-second Burn',
  (mindscape, owner, res, tea) => {
    for (const [windFirst, ordinary, spent] of [
      [true, 19, 20.5],
      [false, 14, 15.5],
    ] as const) {
      for (const spend of [false, true]) {
        const damage = squad('Soldier11', {
          mindscape,
          owner,
          spend,
          windFirst,
          elapsed: 5,
          fireRes: 0.3,
        })
        const mult = spend && owner !== 'Roxy' ? spent : ordinary
        for (const key of [owner ?? 'Velina', 'Soldier11'] as const)
          expect(damage(key, 'vortexDmgInst_fire')).toBeCloseTo(
            128 * 0.93 * mult * res * tea,
            8
          )
      }
    }
  }
)

import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

beforeAll(async () => {
  await loadFormulaSheets(
    [
      'Velina',
      'Soldier11',
      'Anby',
      'Nicole',
      'Piper',
      'Soukaku',
      'Miyabi',
      'Roxy',
    ],
    []
  )
})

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
  const members: CharacterKey[] = ['Velina', contributor]
  if (owner) members.push('Roxy')
  const choose = conditionalEntries('Velina', 'Velina', null)
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: key === 'Velina' ? 60 : 1,
          promotion: key === 'Velina' ? 5 : 0,
          core: key === 'Velina' ? core : 0,
          mindscape: key === 'Velina' ? mindscape : 0,
          potential: 0,
          basic: 1,
          dodge: 1,
          special: 1,
          assist: 1,
          chain: 1,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    enemy.common.res_.fire.add(fireRes),
    conditionalEntries('anomaly', 'Velina', null)('anomTimePassed', elapsed),
    conditionalEntries(
      'anomaly',
      contributor,
      null
    )('vortexWindsweptFirst', +windFirst),
    ...(spend ? [choose('spendWindbite', 1)] : []),
    ...(owner
      ? [choose('vortexOwner', Number(getCharacterMeta(owner).id))]
      : []),
  ])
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

// #141 full-duration examples. Level 1 ATK × AP/100 from the 3.4 generated
// stats/Data/Characters files, with Tea Party separate from the multiplier.
// https://upload-os-bbs.hoyolab.com/upload/2026/06/16/306023932/bdb5237a85e11276d30e601dcc5f420f_2862057778100771986.png
it.each([
  ['Soldier11', 'fire', 128 * 0.93, 1, 19, 20.5],
  ['Anby', 'electric', 95 * 0.93, 1, 19, 20.5],
  ['Nicole', 'ether', 93 * 0.93, 1, 19, 20.5],
  ['Piper', 'physical', 109 * 1.18, 1.1, 8.75, 10.25],
  ['Soukaku', 'ice', 96 * 0.96, 1, 13.75, 15.25],
  ['Miyabi', 'frost', 127 * 1.48, 1.1, 15, 16.5],
] as const)(
  'uses %s’s buildup and Velina’s Tea Party on both %s listings in either order',
  (contributor, attr, factor, tea, ordinary, spent) => {
    for (const windFirst of [true, false]) {
      for (const spend of [true, false]) {
        const damage = squad(contributor, { spend, windFirst })
        for (const key of ['Velina', contributor] as const) {
          expect(damage(key, `vortexDmgInst_${attr}`)).toBeCloseTo(
            factor * tea * (spend ? spent : ordinary),
            8
          )
        }
      }
    }
  }
)

// 3.4 capture in #273: Velina applied Windswept, then stayed off field while
// Miyabi landed every triggering Frost Anomaly. The Vortex that spent two
// Windbite rose from 452,515 to 497,767 and the next returned to 452,515.
// Compared with the same run's ordinary Vortex, the ratio matches Core F's
// additive 1.5 (15 to 16.5). A Velina-only trigger would have left 452,515.
// https://github.com/hiranaka99/zzz-optimizer/issues/273#issuecomment-7890698770
it('adds the Windbite multiplier when Miyabi triggers Vortex on Velina’s Wind', () => {
  const ordinaryShown = 452515
  const spentShown = 497767
  const ordinary = squad('Miyabi', { windFirst: true })
  const spent = squad('Miyabi', { windFirst: true, spend: true })
  for (const key of ['Velina', 'Miyabi'] as const) {
    const before = ordinary(key, 'vortexDmgInst_frost')
    const after = spent(key, 'vortexDmgInst_frost')
    expect(after / before).toBeCloseTo(16.5 / 15, 8)
    // 452,515 × 1.1 = 497,766.5, shown as 497,767. Both shown numbers are
    // rounded, so allow one point.
    expect(
      Math.abs((ordinaryShown * after) / before - spentShown)
    ).toBeLessThanOrEqual(1)
    expect(ordinary.optimized(key, 'vortexDmgInst_frost')).toBeCloseTo(
      before,
      6
    )
    expect(spent.optimized(key, 'vortexDmgInst_frost')).toBeCloseTo(after, 6)
  }
})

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

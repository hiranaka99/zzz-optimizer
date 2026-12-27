import { read } from '@genshin-optimizer/pando/engine'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { expect, it } from 'vitest'
import { conditionalEntries, own } from '../..'
import { Phoenix, Roxy, Velina } from '../../meta'
import { squadCalculator } from './testSquad'

const members = ['Velina', 'Roxy'] as const
type WindAgent = (typeof members)[number]

function calculator(
  mindscape: number,
  windswept: readonly WindAgent[],
  seconds?: number,
  team: readonly (WindAgent | 'Anby' | 'Phoenix')[] = members
) {
  const setup = {
    Velina: {
      mindscape,
      conds: {
        // Keep Velina's Vortex available even when Roxy sets Windswept.
        vortexOwner: Number(getCharacterMeta('Velina').id),
        ...(seconds !== undefined && { previousWindsweptSeconds: seconds }),
      },
    },
    // A Wind Abloom that isn't Velina's own, when Phoenix is in the squad
    Phoenix: { conds: { basicAbloom: 1 } },
    Roxy: {},
    Anby: {},
  }
  return squadCalculator(
    team.map((key) => ({ key, ...setup[key] })),
    windswept.map((key) =>
      conditionalEntries('anomaly', key, null)('windswept', 1)
    )
  )
}

function squad(...args: Parameters<typeof calculator>) {
  const calc = calculator(...args)
  return (
    key: WindAgent,
    name:
      | (keyof typeof Velina.formulas & keyof typeof Roxy.formulas)
      | 'basicAbloomDmg'
  ) => {
    const { tag } =
      name === 'basicAbloomDmg'
        ? Phoenix.formulas[name]
        : { Velina, Roxy }[key].formulas[name]
    return calc.withTag({ src: key, dst: key }).compute(read(tag, undefined))
      .val
  }
}

it('lists each M6 bonus once at unlock and hides both while locked', () => {
  const bonuses = (mindscape: number) => {
    const view = calculator(mindscape, members, 0.5).withTag({
      src: 'Velina',
      dst: 'Velina',
    })
    return view
      .listFormulas(own.listing.buffs)
      .filter(
        ({ tag }) => tag.sheet === 'Velina' && tag.name?.startsWith('m6_')
      )
      .map((bonus) => view.compute(bonus).val)
      .sort((a, b) => a - b)
  }
  expect(bonuses(5)).toEqual([])
  expect(bonuses(6)).toEqual([0.0125, 0.2])
})

it('gives only Velina 20% Wind buildup once at M6 with any shared Windswept and no time set', () => {
  const base = squad(6, [])
  const buildup = 'anomalyBuildupInst'
  expect(base('Velina', buildup)).toBeGreaterThan(0)
  for (const sources of [['Velina'], ['Roxy'], members] as const) {
    const active = squad(6, sources)
    expect(active('Velina', buildup) / base('Velina', buildup)).toBeCloseTo(
      1.2,
      6
    )
    expect(active('Roxy', buildup)).toEqual(base('Roxy', buildup))
  }
  expect(squad(5, ['Roxy'])('Velina', buildup)).toEqual(
    squad(5, [])('Velina', buildup)
  )
})

// #141, CNPRODWin3.4.0 rev 21230404. Solo keeps Tea Party Etiquette out of the ratio.
it.each([
  [0, 1],
  [0.5, 1.0125],
  [1, 1.025],
  [16, 1.4],
  [23, 1.4],
])(
  'applies the reapplication bonus once at %f seconds without changing buildup',
  (seconds, ratio) => {
    const solo = (time?: number) => squad(6, ['Velina'], time, ['Velina'])
    const base = solo()
    const active = solo(seconds)
    const hit = 'anomalyDmgInst'
    expect(active('Velina', hit) / base('Velina', hit)).toBeCloseTo(ratio, 6)
    expect(active('Velina', 'anomalyBuildupInst')).toEqual(
      base('Velina', 'anomalyBuildupInst')
    )
  }
)

it('ignores saved seconds on the first application, below M6, or for negative time', () => {
  const hit = 'anomalyDmgInst'
  expect(squad(6, [], 16)('Velina', hit)).toEqual(squad(6, [])('Velina', hit))
  const locked = squad(5, ['Roxy'])
  expect(squad(5, ['Roxy'], 16)('Velina', hit)).toEqual(locked('Velina', hit))
  expect(squad(6, ['Velina'], -1)('Velina', hit)).toEqual(
    squad(6, ['Velina'])('Velina', hit)
  )
})

it('changes only Velina’s Windswept, even if Roxy marked the enemy or both did', () => {
  const team = [...members, 'Anby'] as const
  const base = squad(6, members, 0, team)
  const both = squad(6, members, 16, team)
  const roxy = squad(6, ['Roxy'], 16, team)
  const hit = 'anomalyDmgInst'
  // M2 Tea Party and M6's stored bonus add together. Excluding Disorder
  // is inferred from the Wind check. No M6 store was measured.
  // https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7885215317
  expect(both('Velina', hit) / base('Velina', hit)).toBeCloseTo(1.65 / 1.25, 6)
  expect(roxy('Velina', hit)).toEqual(both('Velina', hit))
  for (const [key, name] of [
    ['Roxy', hit],
    ['Velina', 'vortexDmgInst_electric'],
    ['Velina', 'disorderDmgInst_wind'],
    ['Velina', 'standardDmgInst'],
  ] as const) {
    expect(base(key, name), name).toBeGreaterThan(0)
    expect(both(key, name), name).toEqual(base(key, name))
  }
  // Phoenix triggers Velina's Windswept
  const abloom = (seconds: number) =>
    squad(6, members, seconds, [...members, 'Phoenix'])(
      'Velina',
      'basicAbloomDmg'
    )
  expect(abloom(0)).toBeGreaterThan(0)
  expect(abloom(16)).toEqual(abloom(0))
})

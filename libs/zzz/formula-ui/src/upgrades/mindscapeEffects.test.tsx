import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { effectiveConditionals } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { loadTeamSheets } from '../teamSheets'
import { unsetMindscapeEffects } from './mindscapeEffects'

/** The names that the player reads for the effects that aren't set */
async function unset(
  agent: CharacterKey | { key: CharacterKey; potential: number },
  from: number,
  to: number,
  /** Conditionals of the Agent that are on */
  ...on: string[]
) {
  const { key, potential } =
    typeof agent === 'string' ? { key: agent, potential: 0 } : agent
  await loadTeamSheets([key], [])
  return unsetMindscapeEffects(
    { key, mindscape: from, potential },
    to,
    on.map((condKey) => ({ sheet: key, condKey, condValue: 1 }))
  ).map((label) => {
    // None of these names depends on the calculator.
    const text = typeof label === 'function' ? label(undefined!, 0) : label
    const { container, unmount } = render(text as ReactNode)
    const name = container.textContent
    unmount()
    return name
  })
}

const anbyM1 = "When the 4th hit of Anby's Basic Attack hits an enemy"
const anbyM6 = 'Stack of Charge consumed'

it('lists the effects of every new Mindscape that are off', async () => {
  expect(await unset('Anby', 0, 1)).toEqual([anbyM1])
  expect(await unset('Anby', 0, 5)).toEqual([anbyM1])
  expect(await unset('Anby', 0, 6)).toEqual([anbyM1, anbyM6])
  expect(await unset('Anby', 1, 6)).toEqual([anbyM6])
  expect(await unset('Anby', 1, 5)).toEqual([])
  expect(await unset('Anby', 0, 6, 'm6ChargeConsumed')).toEqual([anbyM1])
})

it('leaves out effects that the Agent already has', async () => {
  // Mindscapes 1, 2 and 6 only extend her Passion and Gnawed states.
  expect(await unset('Jane', 0, 6)).toEqual([
    'When any squad member triggers the Assault or Disorder effects',
  ])
  // Mindscape 4 adds a bonus to her Sky Knight.
  expect(await unset('Sigrid', 1, 6)).toEqual([])
  // Mindscapes 1 and 4 share an effect.
  const blocked =
    "When successfully Blocking an enemy with Ben's Special Attack or EX Special Attack"
  expect(await unset('Ben', 0, 4)).toEqual([blocked])
  expect(await unset('Ben', 1, 4)).toEqual([])
  // Enemies can be Windswept or Contaminated without his Mindscape 6.
  expect(await unset('Pyrois', 4, 6)).toEqual([
    expect.stringMatching(/^Radiant Edge stacks before the hit/),
  ])
})

it('lists an effect whose control was there before it did anything', async () => {
  // A sheet shows this control next to an attack, and again in the Mindscape.
  const thrusts = 'Thrusts used'
  expect(await unset('Yanagi', 1, 2)).toEqual([thrusts])
  expect(await unset('Yanagi', 1, 2, 'thrusts')).toEqual([])
  // Mindscape 6 only raises how many count.
  expect(await unset('Yanagi', 2, 5)).not.toContain(thrusts)
  expect(await unset('Yanagi', 2, 6)).not.toContain(thrusts)
  const quickUse = 'Special or EX Special used quickly'
  expect(await unset('Koleda', 0, 1)).toEqual([quickUse])
  // Her Potential already gives this setting an effect.
  expect(await unset({ key: 'Koleda', potential: 1 }, 0, 1)).toEqual([])
})

it('names a choice as its control does while nothing is chosen', async () => {
  expect(await unset('Billy', 3, 4)).toEqual([
    'Farther than 20m from the enemy',
  ])
})

it('finds effects that the sheet has outside of the Mindscape', async () => {
  // Each of many skills has this counter from Mindscape 2 on.
  const uses =
    'Uses that build up Embermark (every hit of the skill, Mindscape 2)'
  expect(await unset('Sunbringer', 0, 1)).toEqual([])
  expect(await unset('Sunbringer', 0, 3)).toEqual([uses])
  expect(await unset('Sunbringer', 1, 4)).toEqual([
    uses,
    'Skill that builds up bonus Embermark',
  ])
  expect(await unset('Sunbringer', 2, 3)).toEqual([])
  expect(
    await unset('Sunbringer', 1, 3, 'm2_BasicAttackFlagbearer_uses')
  ).toEqual([])
  // This one has a control of its own.
  expect(await unset('Velina', 3, 5)).toEqual([
    expect.stringMatching(/^EX Special Attack started within the last \d+s$/),
    'Velina’s Wind buildup with M4 active (%)',
  ])
  expect(await unset('Velina', 3, 5, 'windBuildupAtk', 'exSpecialAtk')).toEqual(
    []
  )
})

// Fails if a sheet has no control for a setting that a Mindscape makes count.
it('names every setting that starts to count with a Mindscape, for every Agent', async () => {
  const unnamed: string[] = []
  for (const key of allCharacterKeys) {
    await loadTeamSheets([key], [])
    for (const potential of [0, 6])
      for (const to of [1, 2, 3, 4, 5, 6]) {
        const from = { key, potential, mindscape: to - 1 }
        const before = effectiveConditionals(key, from)
        const added = [
          ...effectiveConditionals(key, { potential, mindscape: to }),
        ].filter((name) => !before.has(name))
        const named = (on: readonly string[]) =>
          unsetMindscapeEffects(
            from,
            to,
            on.map((condKey) => ({ sheet: key, condKey, condValue: 1 }))
          ).length
        expect(named(added), `${key} ${to}`).toBe(0)
        // Counters of several skills share a name, and are on if one is.
        for (const name of added)
          if (
            !name.endsWith('_uses') &&
            !named(added.filter((n) => n !== name))
          )
            unnamed.push(`${key} ${name}`)
      }
  }
  // Their controls need no name here, as both already count at their default.
  expect([...new Set(unnamed)]).toEqual([
    'Remielle m6SpecialVoidflares',
    'Remielle storedSpecialVoidflares',
  ])
})

import { own } from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  dimReadForDisplay,
  joinCatalogRows,
  refFromJoinedRow,
} from '../catalogListing'
import { calc, type Setup } from '../formulaTestUtils'
import { formulaText } from '../formulaText'
import { renderSheet, setupSheets } from './sheetTestUtils'

setupSheets('Phoenix', 'Piper', 'Zhao')

const settings = ['basicAbloom', 'ultAbloom', 'm4Abloom']
const phoenixHits = ['basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg']

const setup = (on: string[]): Setup => ({
  mindscape: 6,
  skillLevel: 1,
  squad: ['Piper', 'Zhao'],
  squadMindscape: { Piper: 6, Zhao: 6 },
  conds: Object.fromEntries(on.map((name) => [name, 1])),
})
/** The squad as Piper's page shows it */
const piper = (on: string[]) =>
  calc('Phoenix', setup(on)).withTag({ src: 'Piper', dst: 'Piper' })

it('lists Phoenix’s hits for a teammate with the teammate’s attribute', () => {
  const listed = (on: string[]) => {
    const view = piper(on)
    return joinCatalogRows('Piper', view.listFormulas(own.listing.formulas))
  }
  const teammates = (rows: ReturnType<typeof listed>) =>
    rows.filter(({ entry }) => !['Piper', 'stat'].includes(entry.sheet))
  // Zhao's squad heals use Zhao's stats, so they stay off Piper's page
  expect(teammates(listed([]))).toEqual([])

  const rows = teammates(listed(settings))
  expect(new Set(rows.map(({ entry }) => entry.name))).toEqual(
    new Set(phoenixHits)
  )
  for (const row of rows) {
    const ref = refFromJoinedRow(row)!
    expect(ref).toEqual({
      sheet: 'Phoenix',
      name: row.entry.name,
      dim: 'anomalyDmg',
    })
    for (const target of [undefined, ref])
      expect(dimReadForDisplay(row, ref.dim, target)?.tag.attribute).toBe(
        'physical'
      )
  }
})

it('names the Base DMG of a teammate’s hit in its tooltip', () => {
  const view = piper(settings)
  const hit = view
    .listFormulas(own.listing.formulas)
    .find(({ tag }) => tag.name === 'm4AbloomDmg')!
  const { formula, deps } = formulaText(view.compute(hit) as never)
  const text = (node: React.ReactNode) =>
    render(node).container.textContent?.replace(/\s+/g, ' ').trim()
  expect(text(formula)).toMatch(/^Base DMG [\d.]+ × /)
  const base = deps.find(({ name }) => text(name)?.startsWith('Base DMG'))!
  expect(text(base.formula)).toMatch(/DMG Multiplier 600% × Final ATK/)
})

it('shows each multiplier, bonus and hit next to its setting', () => {
  const { container } = renderSheet('Phoenix', setup(settings))
  // Skill level 5, two each from Mindscapes 3 and 5: 225% + 4 × 20% and
  // 300% + 4 × 27%
  const text = container.textContent!.replace(/\s+/g, ' ')
  const hit = '[\\d,.]+'
  expect(text).toMatch(
    new RegExp(
      `Basic Attack Abloom Basic Attack Abloom DMG Multiplier305%Basic Attack Abloom CRIT DMG40%Phoenix: Basic Attack Abloom DMG${hit}`
    )
  )
  expect(text).toMatch(
    new RegExp(
      `Ultimate Abloom Ultimate Abloom DMG Multiplier408%Ultimate Abloom CRIT DMG40%Phoenix: Ultimate Abloom DMG${hit}`
    )
  )
  expect(text).toMatch(
    new RegExp(
      `Additional Abloom instance Mindscape 4 Abloom DMG Multiplier600%Phoenix: Mindscape 4 Abloom DMG${hit}`
    )
  )
  expect(text).toContain('Abloom DEF Ignore40%')
})

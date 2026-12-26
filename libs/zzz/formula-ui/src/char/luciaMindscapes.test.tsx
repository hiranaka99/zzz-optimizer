import {
  conditionalEntries,
  own,
  ownBuff,
} from '@genshin-optimizer/zzz/formula'
import { fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { calc, type Setup } from '../formulaTestUtils'
import {
  renderSheet,
  section,
  sectionRows,
  setupSheets,
} from './sheetTestUtils'

const key = 'Lucia'
const toggles = {
  Yidhari: 'etherVeil',
  Aria: 'etherVeil',
  Cissia: 'etherVeil',
} as const
type Teammate = keyof typeof toggles

setupSheets(key, 'Yidhari', 'Aria', 'Cissia')

type SheetSetup = {
  mindscape: number
  conds?: Record<string, number>
  /** Teammates with their Ether Veil on */
  veils?: Teammate[]
}

/** Lucia's sheet with an initial Max HP of 20,000, and what it shows */
function openSheet({ mindscape, conds = {}, veils = [] }: SheetSetup) {
  const setup: Setup = {
    mindscape,
    conds,
    squad: veils,
    team: veils.map((veil) =>
      conditionalEntries(veil, veil, null)(toggles[veil], 1)
    ),
  }
  const hp = calc(key, setup).compute(own.initial.hp).val
  const update = vi.fn()
  const view = renderSheet(
    key,
    {
      ...setup,
      member: [ownBuff.initial.hp.add(20_000 - hp)],
    },
    update
  )
  return {
    view,
    update,
    /** The rows below one section heading, e.g. `Harmony CRIT DMG30%` */
    rows: (heading: string) => sectionRows(view, heading),
  }
}

const core = 'Core Passive: Lost Nocturne'
const exSpecial = 'EX Special Attack: Symphony of the Reaper - Daybreak'
const m2 = 'Great Magician'
const m6 = 'The Never-Ending Journey'
const wellspring = 'Ether Veil: Wellspring is active'
const other = 'Lucia is inside an Ether Veil without its own setting'
const m6Rows = [
  'ATK while Lucia is inside any Ether Veil400',
  'Harmony CRIT Rate100%',
  'Harmony CRIT DMG30%',
]

// Special level 12 and 20,000 initial Max HP: 12 + 100 × (5 + 12 × 0.2),
// HakushinData c89ce79, character/1451.json:860
it("names the squad's Sheer Force from Darkbreaker on her EX Special Attack", () => {
  const { rows } = openSheet({ mindscape: 0, conds: { darkbreaker: 1 } })
  expect(rows(exSpecial)).toContain('Darkbreaker Sheer Force752')
})

// HakushinData c89ce79, character/1451.json:1825, :1851 and :1875
describe("Lucia's Mindscapes in an Ether Veil", () => {
  it.each<{ name: string; setup: Partial<SheetSetup>; isWellspring: boolean }>([
    {
      name: 'another Ether Veil',
      setup: { conds: { otherEtherVeil: 1 } },
      isWellspring: false,
    },
    { name: "Aria's", setup: { veils: ['Aria'] }, isWellspring: false },
    { name: "Cissia's", setup: { veils: ['Cissia'] }, isWellspring: false },
    {
      name: 'her Wellspring',
      setup: { conds: { etherVeil: 1 } },
      isWellspring: true,
    },
    {
      name: "Yidhari's Wellspring",
      setup: { veils: ['Yidhari'] },
      isWellspring: true,
    },
    {
      name: 'every one of them',
      setup: {
        conds: { etherVeil: 1, otherEtherVeil: 1 },
        veils: ['Yidhari', 'Cissia'],
      },
      isWellspring: true,
    },
  ])(
    'shows the Mindscape 6 buffs once with $name, and Mindscape 2 only in Wellspring',
    ({ setup, isWellspring }) => {
      const { rows } = openSheet({
        mindscape: 6,
        ...setup,
        conds: { darkbreaker: 1, ...setup.conds },
      })
      expect(rows(m6)).toEqual(m6Rows)
      expect(rows(m2)).toEqual(
        isWellspring ? ['Harmony DMG Bonus15%', 'Sheer DMG15%'] : []
      )
    }
  )

  it('shows no Mindscape 6 buffs without an Ether Veil', () => {
    expect(openSheet({ mindscape: 6 }).rows(m6)).toEqual([])
  })

  it.each([
    { toggle: 'etherVeil', hp: ['Combat HP%5%'] },
    { toggle: 'otherEtherVeil', hp: [] },
  ])('shows the Core Passive Max HP $hp with $toggle on', ({ toggle, hp }) => {
    expect(
      openSheet({ mindscape: 6, conds: { [toggle]: 1 } }).rows(core)
    ).toEqual(hp)
  })

  it('has its own toggle for another Ether Veil at Mindscape 6, apart from Wellspring', () => {
    const { view, update } = openSheet({ mindscape: 6 })
    const headings = (name: string) =>
      view
        .getAllByRole('button', { name })
        .map((button) => section(view, button))
    expect(headings(other)).toEqual([m6])
    expect(headings(wellspring)).toEqual([core, m2])
    fireEvent.click(view.getByRole('button', { name: other }))
    expect(update.mock.calls).toEqual([[key, 'otherEtherVeil', key, null, 1]])
  })
})

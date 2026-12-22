import { Calculator } from '@genshin-optimizer/game-opt/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  discTagMapNodeEntries,
  loadFormulaSheets,
  wengineTagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import { act, fireEvent, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { addSourceNames, linesOf, openPanel } from './formulaTestUtils'

beforeAll(async () => {
  addSourceNames()
  await loadFormulaSheets(['Anby', 'Billy'], ['SteamOven', 'CannonRotor'])
})
afterEach(() => {
  vi.restoreAllMocks()
})

const basicHit = 'BasicAttackTurboVolt_0:standardDmg'

const wengine = (key: WengineKey) =>
  wengineTagMapNodeEntries({ key, level: 60, modification: 5, phase: 1 })

// 4 Fanged Metal gives 10% Physical DMG
const generated: TagMapNodeEntries = [
  ...wengine('SteamOven'),
  ...discTagMapNodeEntries(
    { physical_dmg_: 0.3, crit_: 0.24, pen: 27 },
    { FangedMetal: 4 }
  ),
]
// Cannon Rotor gives CRIT Rate, and so do 4 Woodpecker Electro (8%)
const equipped: TagMapNodeEntries = [
  ...wengine('CannonRotor'),
  ...discTagMapNodeEntries({ crit_: 0.12 }, { WoodpeckerElectro: 4 }),
]

function compare() {
  const panel = openPanel(
    'Anby',
    basicHit,
    { member: generated },
    { member: equipped }
  )
  const tab = (name: string) => within(panel.dialog).getByRole('tab', { name })
  return { ...panel, tab, show: (name: string) => fireEvent.click(tab(name)) }
}

describe('comparing two builds in the formula panel', () => {
  it("opens each build's stats into that build's own gear", () => {
    const { sources, show } = compare()
    expect(sources('CRIT Rate 29.0%')).toEqual([
      'Drive Disc stats 24%',
      'Base stat 5%',
    ])
    expect(sources(/ DMG Bonus 40%/)).toEqual([
      'Fanged Metal 10%',
      'Drive Disc stats 30%',
    ])

    show('Equipped build')
    expect(sources('CRIT Rate 45%')).toEqual([
      'Cannon Rotor 20%',
      'Woodpecker Electro 8%',
      'Drive Disc stats 12%',
      'Base stat 5%',
    ])
    expect(sources(/ DMG Bonus 0%/)).toEqual(['No sources'])

    show('Build 1')
    expect(sources(/ DMG Bonus 40%/)).toContain('Fanged Metal 10%')
  })

  it('says which build is shown, starting with the one that was clicked', () => {
    const { dialog, tab, show } = compare()
    const selected = () =>
      within(dialog).getByRole('tab', { selected: true }).textContent
    expect(selected()).toBe('Build 1')
    const formula = within(dialog).getByRole('tabpanel', { name: 'Build 1' })
    expect(tab('Equipped build').getAttribute('aria-controls')).toBe(formula.id)
    expect(formula.textContent).toContain('DMG Bonus 40%')

    show('Equipped build')
    expect(selected()).toBe('Equipped build')
    expect(
      within(dialog).getByRole('tabpanel', { name: 'Equipped build' })
        .textContent
    ).toContain('DMG Bonus 0%')
  })

  it('switches by keyboard', () => {
    const { tab } = compare()
    act(() => tab('Build 1').focus())
    fireEvent.keyDown(tab('Build 1'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tab('Equipped build'))
    fireEvent.click(document.activeElement!)
    expect(tab('Equipped build').getAttribute('aria-selected')).toBe('true')
  })

  it('works out the equipped build only when it is shown, and keeps its rows open', () => {
    const { statRows, show } = compare()
    const trace = vi.spyOn(Calculator.prototype, 'traceStat')
    fireEvent.click(statRows(/^CRIT Rate/)[0])
    expect(trace).toHaveBeenCalledTimes(1)

    show('Equipped build')
    expect(trace).toHaveBeenCalledTimes(2)
    expect(trace.mock.contexts[1]).not.toBe(trace.mock.contexts[0])
    const [row] = statRows(/^CRIT Rate/)
    expect(row.getAttribute('aria-expanded')).toBe('true')
    expect(linesOf(row)).toContain('Woodpecker Electro 8%')
    expect(statRows(/DMG Bonus/)[0].getAttribute('aria-expanded')).toBe('false')
  })

  it('has nothing to switch without a comparison', () => {
    const { dialog } = openPanel('Anby', basicHit, { member: generated })
    expect(within(dialog).queryByRole('tab')).toBeNull()
    expect(within(dialog).queryByRole('tabpanel')).toBeNull()
  })

  it('says so when only one of the builds has the hit', () => {
    // Only Cannon Rotor adds this hit
    const { dialog, statRows } = openPanel(
      'Billy',
      'damage',
      { sheet: 'CannonRotor', member: wengine('CannonRotor') },
      { member: wengine('SteamOven') }
    )
    expect(statRows(/^CRIT Rate/)).not.toHaveLength(0)
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Equipped build' }))
    expect(within(dialog).getByRole('tabpanel').textContent).toBe(
      'This build doesn’t have this value.'
    )
  })
})

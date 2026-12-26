import { Calculator } from '@genshin-optimizer/game-opt/engine'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import { prod } from '@genshin-optimizer/pando/engine'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  discTagMapNodeEntries,
  own,
  ownBuff,
  wengineTagMapNodeEntries,
} from '@genshin-optimizer/zzz/formula'
import { act, fireEvent, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { addSourceNames, linesOf, openPanel, rowsIn } from './formulaTestUtils'
import { loadTeamSheets } from './teamSheets'

beforeAll(async () => {
  addSourceNames()
  await loadTeamSheets(['Anby', 'Ben', 'Billy'], ['SteamOven', 'CannonRotor'])
})
afterEach(() => {
  vi.restoreAllMocks()
})

const basicHit = 'BasicAttackTurboVolt_0:standardDmg'

const wengine = (key: WengineKey) =>
  wengineTagMapNodeEntries({ key, level: 60, modification: 5, phase: 1 })

// 4 Fanged Metal give 10% Physical DMG
// (3.4 text,
// libs/zzz/dm-localization/assets/locales/en/disc_FangedMetal_gen.json desc2)
const generated: TagMapNodeEntries = [
  ...wengine('SteamOven'),
  ...discTagMapNodeEntries(
    { physical_dmg_: 0.3, crit_: 0.24, pen: 27 },
    { FangedMetal: 4 }
  ),
]
// Cannon Rotor gives CRIT Rate (libs/zzz/stats/Data/Wengine/CannonRotor.json),
// and so do 4 Woodpecker Electro (8%, disc_WoodpeckerElectro_gen.json desc2)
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
      'Fanged Metal · 2-Set 10%',
      'Drive Disc stats 30%',
    ])

    show('Equipped build')
    expect(sources('CRIT Rate 45%')).toEqual([
      'Cannon Rotor 20%',
      'Woodpecker Electro · 2-Set 8%',
      'Drive Disc stats 12%',
      'Base stat 5%',
    ])
    expect(sources(/ DMG Bonus 0%/)).toEqual(['No sources'])

    show('Build 1')
    expect(sources(/ DMG Bonus 40%/)).toContain('Fanged Metal · 2-Set 10%')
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
    expect(linesOf(row)).toContain('Woodpecker Electro · 2-Set 8%')
    expect(statRows(/DMG Bonus/)[0].getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps the same source open, not the one that takes its place', () => {
    const build = (stat: NumNode, flatAtk: TagMapNodeEntries) => ({
      member: [...flatAtk, ownBuff.combat.common_dmg_.add(prod(stat, 1e-4))],
    })
    const { dialog, follow, statRows } = openPanel(
      'Ben',
      'BasicAttackDebtReconciliation_0:standardDmg',
      build(own.final.atk, []),
      build(own.final.def, [ownBuff.initial.atk.add(100)])
    )
    const bonus = /^DMG Bonus \d/
    follow(bonus, /^From ATK/)
    // Ben gains 80% of his initial DEF as ATK (char_Ben_gen.json core)
    follow(/^Final ATK/, /flat ATK/, /^Ben/)

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Equipped build' }))
    const [fromDef] = rowsIn(statRows(bonus)[0])
    expect(fromDef.textContent).toMatch(/^From DEF/)
    expect(fromDef.getAttribute('aria-expanded')).toBe('false')
    const flat = rowsIn(statRows(/^Final ATK/)[0]).find((row) =>
      /flat ATK/.test(row.textContent)
    )!
    expect(linesOf(flat)).toEqual([
      'Ben · Core Passive: Guardian 579.23',
      'Other source 100',
    ])
    expect(rowsIn(flat)[0].getAttribute('aria-expanded')).toBe('true')
  })

  it('does not open a part of ATK that only takes the place of another', () => {
    // Without bonuses in combat, Final ATK has no Initial ATK of its own
    const { dialog, sources, follow, statRows } = openPanel(
      'Anby',
      basicHit,
      { member: [ownBuff.combat.atk_.add(0.2)] },
      {}
    )
    follow(/^Final ATK/, /^Initial ATK/)
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Equipped build' }))
    expect(sources(/^Final ATK/)).toEqual(['Base ATK 658.96'])
    const [base] = rowsIn(statRows(/^Final ATK/)[0])
    expect(base.getAttribute('aria-expanded')).toBe('false')
  })

  it('has nothing to switch without a comparison', () => {
    const { dialog } = openPanel('Anby', basicHit, { member: generated })
    expect(within(dialog).queryByRole('tab')).toBeNull()
    expect(within(dialog).queryByRole('tabpanel')).toBeNull()
  })

  it('says so when only one of the builds has the hit', () => {
    // Only Cannon Rotor adds this hit (wengine_CannonRotor_gen.json phaseDescs)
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

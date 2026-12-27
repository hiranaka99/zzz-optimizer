import { initialWengine, type ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { addDisc } from './gearTestUtils'
import { linkEmptyInventory } from './liveImportTestUtils'
import {
  changeRow,
  changeRows,
  changesTried,
  clickWhatWouldHelp,
  renderOptimize,
  setupAnby,
  upgradeRows,
  upgradesChecked,
} from './optimizeTestUtils'

afterEach(() => vi.unstubAllGlobals())

const skills = 'One more skill level'
const mindscapes = 'Further Mindscapes'
const phase = 'One more W-Engine phase'

/** Anby, whose target only gains from her Basic Attack skill, ATK and CRIT */
function setup() {
  const { database } = setupAnby({})
  database.teams.setTargetHit('Anby', {
    sheet: 'Anby',
    name: 'BasicAttackThunderbolt_0',
    dim: 'standardDmg',
  })
  return database
}

const wearEngine = (database: ZzzDatabase, phase: 1 | 4 = 1) =>
  database.wengines.new({
    ...initialWengine('SteamOven'),
    level: 60,
    phase,
    location: 'Anby',
  })

async function open(database: ZzzDatabase) {
  await renderOptimize(database)
  await clickWhatWouldHelp()
  return within(screen.getByRole('region', { name: 'What would help' }))
}

it('ranks skill levels, Mindscapes and the W-Engine phase, and changes nothing', async () => {
  const database = setup()
  wearEngine(database)
  addDisc(database, '2', { level: 15, location: 'Anby' })
  const before = JSON.stringify(database.storage.entries)
  await open(database)
  // Five skills, as the Core Skill is at its maximum, six Mindscapes, a phase
  // and nine substats, as flat ATK is the main stat of the only disc
  await changesTried(21)
  const [first, ...others] = changeRows(skills)
  expect(first).toMatch(/^Basic Lv\. 2\+[\d.]+%$/)
  expect(others).toHaveLength(4)
  for (const row of others) expect(row).toMatch(/ Lv\. 2No gain$/)
  const rows = changeRows(mindscapes)
  // Mindscape 6 has the skill levels of 5 and 3, and 4 those of 3.
  expect(rows.map((row) => row.match(/^Mindscape (\d)/)![1])).toEqual([
    '5',
    '6',
    '3',
    '4',
    '1',
    '2',
  ])
  expect(rows[0]).toMatch(/^Mindscape 5\+[\d.]+%/)
  expect(rows[5]).toMatch(/^Mindscape 2No gain/)
  // The W-Engine only adds Impact.
  expect(changeRows(phase)).toEqual(['Phase 2No gain'])
  expect(JSON.stringify(database.storage.entries)).toBe(before)
})

it('lists the new effects of a Mindscape until they are set', async () => {
  const database = setup()
  database.chars.set('Anby', { mindscape: 1 })
  await open(database)
  await changesTried(10)
  const unset = 'New conditional effects that aren’t set yet:'
  const effects = () =>
    screen
      .queryAllByRole('list', { name: unset })
      .map((list) => list.textContent)
  expect(changeRow(mindscapes, 'Mindscape 5')).not.toContain(unset)
  expect(changeRow(mindscapes, 'Mindscape 6')).toContain(unset)
  // She already has the effect of Mindscape 1, although it is off.
  expect(effects()).toEqual(['Stack of Charge consumed'])
  await act(async () => {
    database.teams.setConditional(
      'Anby',
      'Anby',
      'm6ChargeConsumed',
      'Anby',
      null,
      1
    )
  })
  await changesTried(10)
  expect(effects()).toEqual([])
  expect(changeRows(mindscapes)[0]).toMatch(/^Mindscape 6\+/)
})

it('names an effect whose control changes its text', async () => {
  const { database } = setupAnby({})
  database.chars.getOrCreate('Sunbringer')
  database.chars.set('Sunbringer', { mindscape: 3 })
  database.dbMeta.set({ optCharKey: 'Sunbringer' })
  await open(database)
  // Five skills and three Mindscapes
  await changesTried(8)
  const lists = screen.getAllByRole('list', {
    name: 'New conditional effects that aren’t set yet:',
  })
  expect(lists.map(({ textContent }) => textContent)).toEqual(
    Array(3).fill('Skill that builds up bonus Embermark')
  )
})

it('has no rows for what is at its maximum', async () => {
  const database = setup()
  wearEngine(database, 4)
  const { chars, wengines } = database
  chars.set('Anby', { level: 20, mindscape: 5 })
  const panel = await open(database)
  // Five skills, as the Core Skill can't go higher at Lv. 20, a Mindscape and
  // a phase
  await changesTried(7)
  expect(changeRows(skills)).toHaveLength(5)
  expect(changeRow(skills, 'Core')).toBeUndefined()
  await act(async () => void chars.set('Anby', { core: 0 }))
  await changesTried(8)
  expect(changeRow(skills, 'Core Lv. 1')).toBeTruthy()
  const max = { basic: 3, dodge: 3, assist: 3, special: 3, chain: 3 }
  await act(async () => {
    chars.set('Anby', { ...max, core: 1, mindscape: 6 })
  })
  await changesTried(1)
  expect(changeRows(phase)).toEqual(['Phase 5No gain'])
  expect(panel.queryByRole('list', { name: skills })).toBeNull()
  expect(panel.queryByRole('list', { name: mindscapes })).toBeNull()
  const [id] = wengines.keys
  await act(async () => void wengines.set(id, { phase: 5 }))
  expect(panel.queryByRole('list')).toBeNull()
  expect(panel.queryByText(/calculated/)).toBeNull()
  expect(panel.getByText(/wears no Drive Discs/)).toBeTruthy()
})

it('says which gear is missing and still compares the rest', async () => {
  const database = setup()
  const panel = await open(database)
  await changesTried(11)
  expect(panel.getByText(/no W-Engine and no Drive Discs/)).toBeTruthy()
  expect(panel.getAllByRole('button', { name: 'Equip gear' })).toHaveLength(1)
  expect(panel.queryByRole('list', { name: phase })).toBeNull()
  await act(async () => {
    addDisc(database, '2', { level: 15, location: 'Anby' })
  })
  await changesTried(20)
  expect(panel.getByText(/no W-Engine, so there is no phase/)).toBeTruthy()
  expect(panel.queryByText(/no Drive Discs/)).toBeNull()
  await act(async () => void wearEngine(database))
  await changesTried(21)
  expect(panel.queryByRole('button', { name: 'Equip gear' })).toBeNull()
})

it('compares upgrades and changes without editing the inventory while Live Import locks it', async () => {
  const database = setup()
  await linkEmptyInventory(database)
  wearEngine(database)
  addDisc(database, '2', { level: 15, location: 'Anby' })
  addDisc(database, '2')
  await renderOptimize(database)
  expect(database.canEditInventory()).toBe(false)
  const before = JSON.stringify(database.storage.entries)

  await clickWhatWouldHelp()
  await changesTried(21)
  expect(changeRow('One more substat roll', 'CRIT Rate')).toMatch(/\+[\d.]+%$/)
  expect(changeRow(skills, 'Basic Lv. 2')).toMatch(/\+[\d.]+%$/)
  expect(changeRows(mindscapes)).toHaveLength(6)
  expect(changeRows(phase)).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: 'Upgrade candidates' }))
  await upgradesChecked(/^1 disc checked/)
  expect(upgradeRows()).toHaveLength(1)
  expect(JSON.stringify(database.storage.entries)).toBe(before)
})

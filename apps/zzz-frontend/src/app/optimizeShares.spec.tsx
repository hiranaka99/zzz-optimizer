import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type BuildGear,
  getTeamTarget,
  initialWengine,
  type TargetHit,
  ZzzDatabase,
  importZOOD,
} from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import { renderOptimize, setupAnby } from './optimizeTestUtils'

// The first render imports Anby's sheets and the Optimize panel. On a busy
// machine that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setupAnby({}).database)
  unmount()
}, 30000)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const hit = (name: string, count = 1, dim = 'standardDmg') =>
  ({ ref: { sheet: 'Anby', name, dim }, count }) as TargetHit
const turboVolt = hit('BasicAttackTurboVolt_0', 12)
const chain = hit('ChainAttackElectroEngine_0', 1.5)
const anomaly = hit('anomalyDmgInst', 3, 'anomalyDmg')
/** Only an Attack Agent with this W-Engine has it. */
const cannon = {
  ref: { sheet: 'CannonRotor', name: 'damage', dim: 'standardDmg' },
  count: 2,
} as TargetHit

/** Anby wears level 0 discs. Better ones for CRIT and Anomalies are free. */
function setup(...hits: TargetHit[]) {
  const { database, configId } = setupAnby({
    levelLow: 0,
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
    maxBuildsToShow: 3,
  })
  const wengineId = database.wengines.new({
    ...initialWengine('DemaraBatteryMarkII'),
    location: 'Anby',
  })
  const gear = (level: number, anomaly = false): BuildGear => ({
    wengineId,
    discIds: objKeyMap(allDiscSlotKeys, (slotKey) =>
      database.discs.new({
        slotKey,
        setKey: Number(slotKey) <= 4 ? 'AstralVoice' : 'BloodwingNocturne',
        rarity: 'S',
        level,
        mainStatKey: discSlotToMainStatKeys[slotKey][0],
        substats: [
          { key: 'pen', upgrades: 1 },
          { key: 'def_', upgrades: 1 },
          {
            key: anomaly ? 'anomProf' : 'crit_dmg_',
            upgrades: 1 + Math.floor(level / 3),
          },
        ],
        location: level ? '' : 'Anby',
        lock: false,
        trash: false,
      })
    ),
  })
  const worn = gear(0)
  const crit = gear(15)
  const prof = gear(15, true)
  if (hits.length) database.teams.setTargetHits('Anby', hits)
  /** Results of an older search, with what each hit added. */
  const setResults = (
    hits: TargetHit[] | undefined,
    ...builds: [BuildGear, number[]?][]
  ) =>
    database.optConfigs.newOrSetGeneratedBuildList(configId, {
      buildDate: 1,
      target: (hits ?? [turboVolt])[0].ref,
      targetLabel: 'Old hits',
      ...(hits && { hits }),
      builds: builds.map(([gear, hitValues = []]) => ({
        ...gear,
        value: hitValues.reduce((sum, value) => sum + value, 0),
        ...(hitValues.length && { hitValues }),
      })),
    })
  const save = (name: string, gear: BuildGear) =>
    database.generatedBuildList.saveBuild({ agent: 'Anby', name, gear })
  return { database, configId, worn, crit, prof, setResults, save }
}

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))
const row = (name: string) => screen.getByRole('group', { name })
/** The lists of hits in the card of a build. */
const shareLists = (name: string) =>
  within(
    row(name).closest<HTMLElement>('[class*="MuiCard-root"]')!
  ).queryAllByRole('list', { name: /Share of each hit/ })
type Share = { label: string; share?: string; change?: string }
/** What a list says about each hit. */
const read = (list: HTMLElement): Share[] =>
  within(list)
    .getAllByRole('listitem')
    .map(({ children: [label, count, share, change] }) => ({
      label: `${label.textContent} ${count.textContent}`,
      share: share.textContent || undefined,
      change: change?.textContent || undefined,
    }))
function shares(name: string) {
  const [list, ...others] = shareLists(name)
  expect(others).toEqual([])
  return read(list)
}
const percents = (hits: Share[]) =>
  hits.map(({ share }) => Number(share?.replace('%', '')))
const tile = () =>
  screen.getByRole('group', { name: 'Target with equipped gear', hidden: true })
const tileShares = () =>
  within(tile())
    .getAllByRole('listitem', { hidden: true })
    .map(({ lastElementChild }) =>
      lastElementChild!.textContent!.match(/%$/)
        ? lastElementChild!.textContent!
        : undefined
    )
const target = (database: ZzzDatabase) =>
  getTeamTarget(database.teams.get('Anby')!)

it('says what each hit adds to every result and the equipped gear, also after the target changed', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup(turboVolt, chain, anomaly)
  const view = await renderOptimize(database)
  click('Optimize')
  await screen.findByText('3 builds found', undefined, { timeout: 15000 })

  const [{ builds }] = database.generatedBuildList.values
  for (const { value, hitValues } of builds)
    expect(hitValues!.reduce((sum, hit) => sum + hit) / value).toBeCloseTo(1, 9)
  const found = ['Build 1', 'Build 2', 'Build 3'].map(shares)
  for (const hits of found) {
    expect(hits.map(({ label }) => label.replace(/.*×/, '×'))).toEqual([
      '× 12',
      '× 1.5',
      '× 3',
    ])
    const sum = percents(hits).reduce((sum, share) => sum + share)
    expect(Math.abs(sum - 100)).toBeLessThanOrEqual(0.15)
    for (const { change } of hits) expect(change).toMatch(/^[+-]?[\d.]+%$/)
  }

  // Another order leaves the results current. Each hit still finds its own base.
  await act(async () => {
    database.teams.setTargetHits('Anby', [anomaly, turboVolt, chain])
  })
  expect(shares('Build 1')).toEqual(found[0])
  await act(async () => {
    database.teams.setTargetHits('Anby', [turboVolt, chain, anomaly])
  })

  // The same gear has the same shares, whether found, compared or worn.
  click('Compare the other builds with build 1')
  const vsBest = shares('Build 2').map(({ change }) => change)
  expect(shares('Build 1').every(({ change }) => !change)).toBe(true)
  click('Compare with equipped')
  click('Equip build 1')
  await screen.findByText(/Equipped build 1 on Anby/)
  expect(shares('Build 1').map(({ change }) => change)).toEqual([
    '0%',
    '0%',
    '0%',
  ])
  expect(shares('Build 2').map(({ change }) => change)).toEqual(vsBest)
  fireEvent.click(screen.getByRole('tab', { name: 'Setup' }))
  await waitFor(() =>
    expect(tileShares()).toEqual(found[0].map(({ share }) => share))
  )
  view.unmount()

  // An older search keeps the shares it found, but has nothing to compare them with.
  const reloaded = new ZzzDatabase(1, database.storage, validation)
  reloaded.teams.setTargetHits('Anby', [{ ...chain, count: 5 }, turboVolt])
  reloaded.teams.set('Anby', { enemyDef: 2000 })
  await renderOptimize(reloaded)
  expect(screen.getByText(/From a previous search/)).toBeTruthy()
  expect(shares('Build 1')).toEqual(
    found[0].map(({ label, share }) => ({ label, share, change: undefined }))
  )
}, 60000)

it('tells the same hit with a Stunned enemy and without apart, in its share and its change', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const once = { ...turboVolt, count: 1 }
  const [on, off, chainOff] = [
    { ...once, stunned: true },
    { ...once, stunned: false },
    { ...chain, stunned: false },
  ]
  const { database, crit, save } = setup(on, off)
  save('Crit', crit)
  await renderOptimize(database)
  click('Optimize')
  await screen.findByText('3 builds found', undefined, { timeout: 15000 })

  const states = (hits: Share[]) =>
    hits.map(({ label }) => label.replace(/.*×/, '×'))
  const check = (name: string) => {
    const hits = shares(name)
    expect(states(hits)).toEqual(['× 1 (Stunned)', '× 1 (not Stunned)'])
    // The enemy takes 150% DMG while Stunned, and nothing else depends on it.
    expect(hits.map(({ share }) => share)).toEqual(['60.0%', '40.0%'])
    // Better discs add as much to both, if each is compared with itself.
    expect(hits[0].change).toMatch(/^\+[\d.]+%$/)
    expect(hits[1].change).toBe(hits[0].change)
  }
  check('Build 1')
  check('Crit')
  click('Compare the other builds with build 3')
  check('Build 1')
  check('Crit')
  click('Compare with equipped')

  // In another order, each one still finds its own base.
  await act(async () => {
    database.teams.setTargetHits('Anby', [on, off, chainOff])
  })
  click('Optimize')
  await waitFor(() => expect(shares('Build 1')).toHaveLength(3), {
    timeout: 15000,
  })
  const found = shares('Build 1')
  expect(states(found)).toEqual([
    '× 1 (Stunned)',
    '× 1 (not Stunned)',
    '× 1.5 (not Stunned)',
  ])
  await act(async () => {
    database.teams.setTargetHits('Anby', [on, chainOff, off])
  })
  expect(screen.queryByText(/From a previous search/)).toBeNull()
  expect(shares('Build 1')).toEqual(found)
  expect(states(shares('Crit'))).toEqual([
    '× 1 (Stunned)',
    '× 1.5 (not Stunned)',
    '× 1 (not Stunned)',
  ])

  // One state for all of them needs no name, and is another target.
  await act(async () => {
    database.teams.setTargetHits('Anby', [on, { ...off, stunned: true }])
  })
  expect(screen.getByText(/From a previous search/)).toBeTruthy()
  expect(shares('Build 1')).toEqual(
    found.map((hit) => ({ ...hit, change: undefined }))
  )
  expect(shares('Crit').map(({ share }) => share)).toEqual(['50.0%', '50.0%'])
  expect(states(shares('Crit'))).toEqual(['× 1', '× 1'])
}, 60000)

it('compares each hit of results with a pinned one, without impossible numbers', async () => {
  const { database, crit, prof, worn, setResults } = setup(turboVolt, chain)
  setResults(
    [turboVolt, chain, anomaly],
    [crit, [6000, 0, 2000]],
    [prof, [3000, 1500, 2000.5]],
    [worn, [0, 0, 0]]
  )
  await renderOptimize(database)
  const text = (name: string) =>
    shares(name).map(({ share, change }) => [share, change])
  expect(text('Build 1')).toEqual([
    ['75.0%', undefined],
    ['0%', undefined],
    ['25.0%', undefined],
  ])
  click('Compare the other builds with build 1')
  expect(shareLists('Build 1')[0].getAttribute('aria-labelledby')).toBeTruthy()
  // From nothing, a hit has no change in percent.
  expect(text('Build 2')).toEqual([
    ['46.2%', '-50%'],
    ['23.1%', '+1500'],
    ['30.8%', '0%'],
  ])
  expect(text('Build 3')).toEqual([
    [undefined, '-100%'],
    [undefined, '0%'],
    [undefined, '-100%'],
  ])
  expect(document.body.textContent).not.toMatch(/NaN|Infinity|∞|undefined/)
}, 30000)

it('takes the key stats of a result from the hit that adds the most to it', async () => {
  const gone = hit('NotARealFormula_0')
  const { database, crit, prof, worn, setResults } = setup(turboVolt)
  setResults(
    [gone, turboVolt, anomaly],
    [crit, [9000, 5000, 200]],
    [prof, [0, 200, 5000]],
    [worn]
  )
  await renderOptimize(database)
  // The biggest hit no longer exists, so nobody knows its stats.
  expect(row('Build 1').textContent).toMatch(/CRIT Rate/)
  expect(row('Build 2').textContent).toMatch(/Anomaly Proficiency/)
  expect(row('Build 2').textContent).not.toMatch(/CRIT Rate/)
  expect(shares('Build 1')[0]).toMatchObject({ label: 'Unknown hit × 1' })
  // Saved without what its hits added
  expect(shareLists('Build 3')).toEqual([])
  expect(row('Build 3').textContent).toMatch(/CRIT Rate/)
}, 30000)

it('scores the hits of saved builds for the target of now, against the equipped gear or a pinned build', async () => {
  const { database, crit, prof, setResults, save } = setup(turboVolt, anomaly)
  setResults([chain, anomaly], [crit, [4000, 1000]])
  save('Crit', crit)
  save('Prof', prof)
  await renderOptimize(database)
  const changes = (hits: Share[]) =>
    hits.map(({ change }) => Number(change?.replace('%', '')))
  const [critHit, critAnomaly] = changes(shares('Crit'))
  const [profHit, profAnomaly] = changes(shares('Prof'))
  // Both are better discs, but each is best at one of the hits.
  expect(critHit).toBeGreaterThan(profHit)
  expect(profAnomaly).toBeGreaterThan(critAnomaly)

  click('Compare the other builds with Crit')
  expect(shares('Crit').every(({ share, change }) => share && !change)).toBe(
    true
  )
  const [hit, anomalyHit] = changes(shares('Prof'))
  const against = (value: number, base: number) =>
    ((100 + value) / (100 + base) - 1) * 100
  expect(Math.abs(hit - against(profHit, critHit))).toBeLessThan(0.2)
  expect(Math.abs(anomalyHit - against(profAnomaly, critAnomaly))).toBeLessThan(
    0.2
  )

  // An older result has the hits of its search, and those of now to compare.
  const [old, now] = shareLists('Build 1')
  expect(read(old)).toMatchObject([{ share: '80.0%' }, { share: '20.0%' }])
  expect(read(old).every(({ change }) => !change)).toBe(true)
  expect(read(now)).toEqual(
    shares('Crit').map((hit) => ({ ...hit, change: '0%' }))
  )

  // One that is pinned counts for the target of now too.
  click('Compare the other builds with build 1')
  expect(changes(shares('Prof'))).toEqual([hit, anomalyHit])

  // Key stats follow each build, and so do the shares.
  await act(async () => {
    database.teams.setTargetHits('Anby', [{ ...turboVolt, count: 1000 }, chain])
  })
  expect(row('Prof').textContent).toMatch(/CRIT Rate/)
  await act(async () => {
    database.teams.setTargetHits('Anby', [
      turboVolt,
      { ...anomaly, count: 1000 },
    ])
  })
  expect(row('Prof').textContent).toMatch(/Anomaly Proficiency/)
}, 30000)

it('shows no share of a total of zero, nor of a hit that is unavailable', async () => {
  const { database } = setup(turboVolt, chain, cannon)
  await renderOptimize(database, false)
  const [first, second, third] = tileShares()
  expect(Number.parseFloat(first!) + Number.parseFloat(second!)).toBeCloseTo(
    100,
    0
  )
  expect(third).toBeUndefined()
  expect(tile().textContent).toMatch(/× 2Unavailable/)
  // Nothing gets through this much RES.
  await act(async () => {
    database.teams.setTargetSettings('Anby', {
      enemyStats: [{ tag: { q: 'res_' }, value: 100 }],
    })
  })
  expect(tileShares()).toEqual([undefined, undefined, undefined])
  expect(tile().textContent).not.toMatch(/NaN|∞/)
}, 30000)

it('marks every hit of the target in the damage formulas', async () => {
  const { database } = setup(turboVolt, anomaly)
  await renderOptimize(database, false)
  click('Show stats')
  const marked = () =>
    [...document.querySelectorAll('[data-tag-row]')]
      .filter((row) => getComputedStyle(row).boxShadow.includes('inset'))
      .map((row) => row.getAttribute('data-tag-row'))
  expect(new Set(marked())).toEqual(
    new Set(['Anby:BasicAttackTurboVolt_0', 'Anby:anomalyDmgInst'])
  )
  await act(async () => {
    database.teams.setTargetHits('Anby', [chain])
  })
  expect(new Set(marked())).toEqual(
    new Set(['Anby:ChainAttackElectroEngine_0'])
  )
}, 30000)

it('names the target in its row and in older results, without outdating current ones', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setup(turboVolt, chain)
  const view = await renderOptimize(database)
  const rename = async (name: string) => {
    click('Edit hits')
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Target hits' })
    )
    const field = dialog.getByRole<HTMLInputElement>('textbox', {
      name: 'Name (optional)',
    })
    field.focus()
    fireEvent.change(field, { target: { value: name } })
    // Leaving the field saves it.
    fireEvent.blur(field)
    fireEvent.click(dialog.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
  expect(
    screen.getByRole('button', { name: /^Target .*Turbo Volt.* \+1 more hit$/ })
  ).toBeTruthy()
  await rename('  Stun window ')
  expect(target(database).name).toBe('Stun window')
  expect(
    screen.getByRole('button', { name: /^Target Stun window 2 hits$/ })
  ).toBeTruthy()

  click('Optimize')
  await screen.findByText('3 builds found', undefined, { timeout: 15000 })
  const list = () =>
    database.generatedBuildList.get(
      database.optConfigs.get(configId)!.generatedBuildListId!
    )!
  expect(list()).toMatchObject({ targetName: 'Stun window' })
  expect(list().targetLabel).toMatch(/Turbo Volt.* \+ /)
  click('Save build 1')
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
  await screen.findByText(/From a search: Stun window · Total DMG/)

  await rename('Outside of Stun')
  expect(screen.queryByText(/From a previous search/)).toBeNull()
  expect(screen.getByText('3 builds found')).toBeTruthy()
  view.unmount()

  const reloaded = new ZzzDatabase(1, database.storage, validation)
  const again = await renderOptimize(reloaded)
  expect(
    screen.getByRole('button', { name: /^Target Outside of Stun 2 hits$/ })
  ).toBeTruthy()
  expect(screen.getByText(/From a previous search/).textContent).toMatch(
    /From a previous search: Stun window · Total DMG/
  )

  // Without a name, the hits describe the target again.
  await rename(' ')
  expect(target(reloaded)).not.toHaveProperty('name')
  expect(
    screen.getByRole('button', { name: /^Target .*Turbo Volt.* \+1 more hit$/ })
  ).toBeTruthy()

  // A backup has both names.
  act(() => {
    reloaded.teams.setTargetName('Anby', 'Backup')
  })
  const restored = new ZzzDatabase(
    1,
    setupAnby({}).database.storage,
    validation
  )
  importZOOD(
    restored,
    JSON.parse(JSON.stringify(reloaded.exportZOOD())),
    false,
    false
  )
  expect(target(restored).name).toBe('Backup')
  expect(
    restored.generatedBuildList.values.map(({ targetName }) => targetName)
  ).toEqual(['Stun window', 'Stun window'])
  again.unmount()
}, 60000)

it('suggests a short name for a build of a target without one', async () => {
  const { database, configId, crit, setResults } = setup(turboVolt, chain)
  const hits = Array<TargetHit>(5).fill(turboVolt)
  const label = 'Basic Attack: Turbo Volt · Basic Attack 1st-Hit × 12'
  setResults(hits, [crit, [500, 500, 500, 500, 500]])
  const listId = database.optConfigs.get(configId)!.generatedBuildListId!
  const targetLabel = hits.map(() => label).join(' + ')
  expect(targetLabel.length).toBeGreaterThan(250)
  await renderOptimize(database)
  const relabel = (targetLabel: string) =>
    act(async () => {
      database.generatedBuildList.set(listId, { targetLabel })
    })
  const suggestion = async (save = false) => {
    click('Save build 1')
    const dialog = within(await screen.findByRole('dialog'))
    const { value, maxLength } = dialog.getByRole<HTMLInputElement>('textbox', {
      name: 'Name',
    })
    expect(value.length).toBeLessThanOrEqual(maxLength)
    fireEvent.click(
      dialog.getByRole('button', { name: save ? 'Save' : 'Cancel' })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    return value
  }
  await relabel(targetLabel)
  expect(await suggestion(true)).toBe(`${label} +4 more hits`)
  expect(await suggestion()).toBe(`${label} +4 more hits (2)`)
  // Even the first hit can have a long name.
  const long = Array(5).fill('x'.repeat(80)).join(' + ')
  await relabel(long)
  expect(await suggestion(true)).toMatch(/^x{50,}… \+4 more hits$/)
  expect(await suggestion()).toMatch(/^x{50,}… \+4 more hits \(2\)$/)
  await relabel('y'.repeat(300))
  expect(await suggestion()).toBe('5 hits')
}, 30000)

it('shows neither shares nor a name for a single hit', async () => {
  const { database, crit, setResults, save } = setup(turboVolt, chain)
  database.teams.setTargetName('Anby', 'Stun window')
  database.teams.setTargetHits('Anby', [turboVolt])
  setResults(undefined, [crit, [500]])
  save('Mine', crit)
  await renderOptimize(database)
  expect(screen.queryByText(/Stun window/)).toBeNull()
  expect(screen.queryByText(/Share of each hit/)).toBeNull()
  click('Add hits')
  const dialog = await screen.findByRole('dialog', { name: 'Target hits' })
  expect(within(dialog).queryByRole('textbox')).toBeNull()
  // The name comes back with the next hit.
  await act(async () => {
    database.teams.setTargetHits('Anby', [turboVolt, chain])
  })
  expect(
    within(dialog).getByRole<HTMLInputElement>('textbox', {
      name: 'Name (optional)',
    }).value
  ).toBe('Stun window')
}, 30000)

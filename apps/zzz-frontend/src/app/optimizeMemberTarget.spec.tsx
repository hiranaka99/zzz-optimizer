import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap, valueString } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type FormulaRef,
  getTeamTarget,
  importZOOD,
  initialWengine,
  type TargetHit,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { calculateAgent } from '@genshin-optimizer/zzz/formula-ui'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  addDisc,
  changeRow,
  clickWhatWouldHelp,
  linkGame,
  renderOptimize,
  upgradeRows,
  upgradesChecked,
} from './optimizeTestUtils'

// Soukaku's gear changes. Her core passive adds to the ATK of Ellen, who has
// Soukaku in her own squad. Astra Yao is in both squads, without one of her own.
const geared = 'Soukaku'
const dealer = 'Ellen'
const third = 'AstraYao'
const wait = { timeout: 20000 }

// The first render imports the sheets and the Optimize panel. On a busy machine
// that takes seconds, so keep it out of the first test's time limit.
beforeAll(async () => {
  const { unmount } = await renderOptimize(setup().database)
  unmount()
}, 60000)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const hit = (name: string): FormulaRef => ({
  sheet: dealer,
  name: `BasicAttackFlashFreezeTrimming_${name}`,
  dim: 'standardDmg',
})
const severalHits: TargetHit[] = [
  { ref: hit('2'), count: 3 },
  { ref: hit('0'), count: 2 },
]
const ownTarget: FormulaRef = { sheet: 'stat', name: 'hp', dim: 'final' }
const atkTarget: FormulaRef = { sheet: 'stat', name: 'atk', dim: 'final' }

/** Gives Astra Yao a target of their own, which Soukaku's ATK adds to. */
function addThirdTarget({ teams }: ZzzDatabase) {
  teams.getOrCreate(third)
  teams.setTeammate(third, geared, 0)
  teams.setTargetHit(third, atkTarget)
  teams.setConditional(third, geared, 'flyTheFlag', geared, null, 1)
}

function setup({ chosen = false } = {}) {
  const storage = createTestSandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, wengines, teams, optConfigs, dbMeta } = database
  dbMeta.set({ optCharKey: geared })
  for (const key of [geared, dealer, third] as const) chars.getOrCreate(key)

  teams.getOrCreate(geared)
  teams.setTeammate(geared, dealer, 0)
  teams.setTeammate(geared, third, 1)
  teams.setTargetHit(geared, ownTarget)
  const configId = optConfigs.new({
    optWengine: false,
    useEquipped: true,
    allowRainbow: true,
    levelLow: 0,
    maxBuildsToShow: 5,
  })
  teams.setTeammateOptConfigId(geared, geared, configId)

  teams.getOrCreate(dealer)
  teams.setTeammate(dealer, geared, 0)
  teams.setTeammate(dealer, third, 1)
  teams.setTargetHit(dealer, hit('2'))
  teams.setConditional(dealer, geared, 'flyTheFlag', geared, null, 1)
  if (chosen) teams.setTargetAgent(geared, dealer)

  const disc = (
    slotKey: DiscSlotKey,
    setKey: DiscSetKey,
    atk: number,
    location: CharacterKey | '' = ''
  ) =>
    addDisc(database, slotKey, {
      setKey,
      level: 15,
      mainStatKey:
        discSlotToMainStatKeys[slotKey].find((key) => key === 'atk_') ??
        discSlotToMainStatKeys[slotKey][0],
      substats: [
        { key: slotKey === '2' || slotKey > '3' ? 'def' : 'atk', upgrades: 1 },
        { key: 'crit_', upgrades: atk },
      ],
      location,
    })
  const worn = objKeyMap(allDiscSlotKeys, (slot) =>
    addDisc(database, slot, { setKey: 'FreedomBlues', location: geared })
  )
  for (const slot of allDiscSlotKeys) disc(slot, 'HormonePunk', 2)
  for (const slot of ['4', '6'] as const) disc(slot, 'AstralVoice', 1)
  // A search would love these, but they belong to the squad.
  const squads = (['4', '5', '6'] as const).map((slot) =>
    disc(slot, 'HormonePunk', 4, dealer)
  )
  wengines.new({
    ...initialWengine('BashfulDemon'),
    level: 60,
    location: geared,
  })
  wengines.new({
    ...initialWengine('DeepSeaVisitor'),
    level: 60,
    location: dealer,
  })
  return { database, storage, configId, worn, squads }
}

const reload = (database: ZzzDatabase) =>
  new ZzzDatabase(1, database.storage, validation)
const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const targetButton = () => document.getElementById('opt-target')!
const openTab = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('tab', { name }))
const dealt = async (database: ZzzDatabase) =>
  (await calculateAgent(database, dealer))!.value!
const change = (edit: () => void) => act(async () => edit())
const isPrevious = () => !!screen.queryByText(/^From a previous search/)

async function openPicker() {
  const opener = button('Use a teammate’s target')
  opener.focus()
  fireEvent.click(opener)
  return within(
    await screen.findByRole('dialog', { name: 'Whose target to use' })
  )
}
/** The row of an Agent in the picker, once it has nothing left to load */
async function row(
  picker: Awaited<ReturnType<typeof openPicker>>,
  name: string
) {
  await waitFor(() => expect(picker.queryByText('Loading…')).toBeNull(), wait)
  return picker.getByRole('heading', { name }).closest('li')!
}
async function search(count: RegExp = /builds? found/) {
  click('Optimize')
  await screen.findByText(count, undefined, wait)
}

it('lists the targets of the squad and uses the one that the player chooses', async () => {
  const { database } = setup()
  await renderOptimize(database, false)
  const picker = await openPicker()
  expect(picker.getAllByRole('listitem')).toHaveLength(3)
  const own = await row(picker, 'Soukaku’s own target')
  expect(own.textContent).toContain('In use')
  expect(within(own).queryByRole('button')).toBeNull()

  const ellen = await row(picker, 'Ellen’s target')
  expect(ellen.textContent).toContain('Flash Freeze Trimming')
  expect(ellen.textContent).toContain(
    `DMG ${valueString(await dealt(database))}`
  )
  const astra = await row(picker, 'Astra Yao’s target')
  expect(astra.textContent).toContain(
    'Soukaku isn’t in the squad on Astra Yao’s own page.'
  )
  expect(within(astra).queryByRole('button')).toBeNull()
  expect(
    within(astra)
      .getByRole('link', { name: 'Open Astra Yao in Optimize' })
      .getAttribute('href')
  ).toBe('/optimize/AstraYao')

  const own_hits = getTeamTarget(database.teams.get(geared)!).hits
  fireEvent.click(
    within(ellen).getByRole('button', { name: 'Use Ellen’s target' })
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(getTeamTarget(database.teams.get(geared)!)).toMatchObject({
    agent: dealer,
    hits: own_hits,
  })
  // The focus is on what names the target now, and opens the choice again.
  await waitFor(() => expect(document.activeElement).toBe(targetButton()))
  expect(targetButton().textContent).toMatch(
    /^Ellen’s target.*Flash Freeze Trimming/
  )
  // Her page is where the hits and the hit mode can be edited.
  expect(
    screen.queryByRole('button', { name: /Add hits|Edit hits/ })
  ).toBeNull()
  expect(document.getElementById('opt-hit-mode')).toBeNull()

  fireEvent.click(targetButton())
  const again = within(
    await screen.findByRole('dialog', { name: 'Whose target to use' })
  )
  expect((await row(again, 'Ellen’s target')).textContent).toContain('In use')
  // Closing without a choice goes back to what opened it.
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(targetButton())
}, 60000)

it('says why a member of the squad can’t be chosen, with a link to where to fix it', async () => {
  const { database } = setup()
  const { chars, teams } = database
  // Only who wears this W-Engine has its hit.
  teams.setTargetHit(dealer, {
    sheet: 'CannonRotor',
    name: 'damage',
    dim: 'standardDmg',
  })
  chars.remove(third)
  await renderOptimize(database, false)
  const picker = await openPicker()
  const reason = async (name: string, text: string, link: string) => {
    const agent = await row(picker, `${name}’s target`)
    expect(agent.textContent).toContain(text)
    expect(within(agent).queryByRole('button')).toBeNull()
    expect(within(agent).getByRole('link').getAttribute('href')).toBe(link)
  }
  await reason(
    'Ellen',
    'Ellen’s target is unavailable with their squad',
    '/optimize/Ellen'
  )
  await reason(
    'Astra Yao',
    'Astra Yao isn’t in your roster.',
    '/optimize/AstraYao'
  )
  // It follows what changes while it is open.
  await change(() => teams.setTargetHit(dealer, hit('2')))
  await waitFor(() => button('Use Ellen’s target'), wait)
  await change(() => teams.setTeammate(dealer, null, 0))
  await reason(
    'Ellen',
    'Soukaku isn’t in the squad on Ellen’s own page.',
    '/optimize/Ellen'
  )
}, 60000)

it.each([
  ['one hit', [{ ref: hit('2'), count: 1 }]],
  ['several hits', severalHits],
])(
  'searches Soukaku’s gear for %s of Ellen, names her, and equips the result',
  async (_, hits) => {
    vi.stubGlobal('Worker', SolverWorker)
    const { database, worn, squads } = setup({ chosen: true })
    database.teams.setTargetHits(dealer, hits)
    const metric = hits.length > 1 ? 'Total DMG' : 'DMG'
    await renderOptimize(database)
    const tile = screen.getByRole('group', {
      name: 'Ellen’s target with Soukaku’s equipped gear',
    })
    const equipped = await dealt(database)
    expect(tile.textContent).toContain(valueString(equipped))
    expect(
      screen.getByText(
        /^Only Soukaku’s gear changes\. .* are those on Ellen’s own page\.$/
      )
    ).toBeTruthy()

    await search()
    const [list] = database.generatedBuildList.values
    expect(list.targetAgent).toBe(dealer)
    const ids = list.builds.flatMap(({ discIds }) => Object.values(discIds))
    expect(ids.some((id) => squads.includes(id!))).toBe(false)
    const [best] = list.builds
    const first = screen.getByRole('group', { name: 'Build 1' })
    expect(first.textContent).toContain(
      `Build 1: Ellen’s ${metric} ${valueString(best.value)}`
    )
    expect(first.textContent).toContain(
      `vs equipped (${valueString(equipped)})`
    )
    // Soukaku's CRIT Rate says nothing about Ellen's hit.
    expect(within(first).queryByText('CRIT Rate')).toBeNull()

    const gear = () =>
      JSON.stringify(
        [dealer, third].map((key) => {
          const { equippedDiscs, equippedWengine } = database.chars.get(
            key as CharacterKey
          )!
          return [equippedDiscs, equippedWengine]
        })
      )
    const others = gear()
    click('Equip build 1')
    await waitFor(() =>
      expect(
        screen.getAllByRole('status').map(({ textContent }) => textContent)
      ).toContainEqual(
        expect.stringMatching(
          /^Equipped build 1 on Soukaku, \+[\d.]+% for Ellen’s target\.$/
        )
      )
    )
    expect(gear()).toBe(others)
    expect((await dealt(database)) / best.value).toBeCloseTo(1, 9)
    await waitFor(() =>
      expect(tile.textContent).toContain(valueString(best.value))
    )
    expect(isPrevious()).toBe(false)

    click(/^Undo/)
    expect(database.chars.get(geared)!.equippedDiscs).toEqual(worn)
    await waitFor(() =>
      expect(tile.textContent).toContain(valueString(equipped))
    )
  },
  60000
)

it('reviews what an equip does to Ellen’s hit, and to who loses gear', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, worn } = setup({ chosen: true })
  await renderOptimize(database)
  await search()
  const [{ builds }] = database.generatedBuildList.values
  const before = await dealt(database)
  const taken = Object.values(builds[0].discIds).find(
    (id) => !Object.values(worn).includes(id!)
  )!
  // Now somebody outside of the squad wears a piece of the build.
  await change(() => {
    database.chars.getOrCreate('Billy')
    database.discs.set(taken, { location: 'Billy' })
  })
  click(/^(Review|Equip) build 1/)
  const review = within(await screen.findByRole('dialog'))
  const ellen = await review.findByRole('group', { name: 'Ellen’s target' })
  await waitFor(
    () => expect(ellen.textContent).toContain(valueString(builds[0].value)),
    wait
  )
  expect(ellen.textContent).toContain(`Before${valueString(before)}`)
  // Soukaku's own target isn't what the player searches for.
  expect(review.queryByRole('group', { name: 'Soukaku' })).toBeNull()
  expect(review.getByRole('group', { name: 'Billy' })).toBeTruthy()
  fireEvent.click(review.getByRole('button', { name: 'Confirm equip' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect((await dealt(database)) / builds[0].value).toBeCloseTo(1, 9)
  click(/^Undo/)
  expect(database.chars.get(geared)!.equippedDiscs).toEqual(worn)
  expect(database.discs.get(taken)!.location).toBe('Billy')
}, 60000)

it('marks results as previous, and stops a search, for what changes on Ellen’s side only', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  const { discs, chars, teams } = database
  await renderOptimize(database)
  await search()
  await change(() => {
    teams.setTargetHit(geared, { ...ownTarget, name: 'atk' })
    teams.setTargetSettings(geared, { critMode: 'crit' })
    teams.setConditional(geared, geared, 'flyTheFlag', geared, null, 1)
    teams.set(geared, { enemyDef: 1 })
  })
  expect(isPrevious()).toBe(false)
  // Each twice: once for finished results, and once for a running search.
  const wear = (location: CharacterKey | '') => discs.set(offHand, { location })
  const offHand = chars.get(dealer)!.equippedDiscs['5']!
  const anything = 'something in Ellen’s setup'
  const changes: [string, edits: (() => void)[], stopped: string][] = [
    ['gear', [() => wear(''), () => wear(dealer)], anything],
    [
      'target',
      ['0', '1'].map((name) => () => teams.setTargetHit(dealer, hit(name))),
      'Ellen’s target',
    ],
    [
      'hit mode',
      (['crit', 'nonCrit'] as const).map(
        (critMode) => () => teams.setTargetSettings(dealer, { critMode })
      ),
      'Ellen’s hit mode',
    ],
    [
      'conditionals',
      [0, 1].map(
        (value) => () =>
          teams.setConditional(
            ...([dealer, geared, 'flyTheFlag', geared, null, value] as const)
          )
      ),
      anything,
    ],
    [
      'enemy',
      [1, 2].map((enemyDef) => () => teams.set(dealer, { enemyDef })),
      anything,
    ],
    [
      'bonus stat',
      [9, 8].map(
        (value) => () =>
          teams.setBonusStat(dealer, { q: 'atk', qt: 'combat' }, value, false)
      ),
      anything,
    ],
    [
      'level of the third member',
      [1, 2].map((level) => () => chars.set(third, { level, promotion: 0 })),
      anything,
    ],
  ]
  for (const [name, [first, second], stopped] of changes) {
    await change(first)
    expect(isPrevious(), name).toBe(true)
    expect(screen.getByText(/^From a previous search/).textContent).toMatch(
      /^From a previous search: Ellen · /
    )
    click('Optimize')
    await change(second)
    expect(
      screen.getByText(`Search stopped because ${stopped} changed.`)
    ).toBeTruthy()
    expect(isPrevious(), name).toBe(true)
    click('Restart')
    await screen.findByText(/builds? found/, undefined, wait)
    expect(isPrevious(), `after ${name}`).toBe(false)
  }
  // Another choice says so, not what came along with it.
  click('Optimize')
  await change(() => teams.setTargetAgent(geared, undefined))
  expect(
    screen.getByText('Search stopped because another target was chosen.')
  ).toBeTruthy()
}, 120000)

it('says that Ellen’s target is gone once she leaves the squad, and has it back when she returns', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  const { teams } = database
  await renderOptimize(database)
  await search()
  const [saved] = database.generatedBuildList.values
  click('Optimize')
  await change(() => teams.setTeammate(geared, null, 0))
  expect(
    screen.getByText(
      'Search stopped because Ellen’s target can’t be used any more.'
    )
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Restart' })).toBeNull()
  expect(
    screen.getByText('Ellen’s target can’t be used right now.')
  ).toBeTruthy()
  expect(screen.getByText(/^Ellen isn’t in Soukaku’s squad\./)).toBeTruthy()
  // It doesn't turn into a search for the own target.
  expect(targetButton().textContent).toMatch(/^Ellen’s target.*Unavailable$/)
  expect(button('Optimize').disabled).toBe(true)
  expect(screen.queryByRole('button', { name: 'Disc filters' })).toBeNull()

  // Neither does a search from the Setup tab, or a shortcut.
  openTab('Setup')
  expect(
    screen.getByText('Ellen’s target can’t be used right now.')
  ).toBeTruthy()
  click('Optimize')
  await change(() => {})
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(
    screen
      .getByRole('tab', { name: /^Optimize & Builds/ })
      .getAttribute('aria-selected')
  ).toBe('true')

  // It offers the others.
  click('Choose another target')
  const picker = within(
    await screen.findByRole('dialog', { name: 'Whose target to use' })
  )
  await row(picker, 'Soukaku’s own target')
  expect(picker.queryByRole('heading', { name: /^Ellen/ })).toBeNull()
  expect(picker.getByRole('button', { name: /^Use Soukaku/ })).toBeTruthy()
  fireEvent.click(picker.getByRole('button', { name: 'Close targets' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await change(() => teams.setTeammate(geared, dealer, 1))
  expect(
    screen.queryByText('Ellen’s target can’t be used right now.')
  ).toBeNull()
  expect(targetButton().textContent).toContain('Flash Freeze Trimming')
  await screen.findByRole('button', { name: 'Disc filters' }, wait)
  // Nothing starts on its own, and the results are still there.
  expect(button('Optimize').disabled).toBe(false)
  expect(isPrevious()).toBe(true)
  expect(database.generatedBuildList.values).toEqual([saved])
}, 60000)

it('explains a choice that Ellen’s page has to fix, with the way there', async () => {
  const { database } = setup({ chosen: true })
  database.teams.setTeammate(dealer, null, 0)
  await renderOptimize(database, false)
  const alert = screen
    .getByText('Ellen’s target can’t be used right now.')
    .closest<HTMLElement>('[role="alert"]')!
  expect(alert.textContent).toContain(
    'Soukaku isn’t in the squad on Ellen’s own page.'
  )
  expect(
    within(alert)
      .getByRole('link', { name: 'Open Ellen in Optimize' })
      .getAttribute('href')
  ).toBe('/optimize/Ellen')
  fireEvent.click(
    within(alert).getByRole('button', { name: 'Use Soukaku’s own target' })
  )
  await waitFor(() => expect(document.activeElement).toBe(targetButton()))
  expect(getTeamTarget(database.teams.get(geared)!).agent).toBeUndefined()
  expect(targetButton().textContent).toContain('HP')
}, 60000)

it('starts no search while Ellen’s target is unavailable', async () => {
  const { database } = setup({ chosen: true })
  await renderOptimize(database)
  await change(() =>
    database.teams.setTargetHit(dealer, {
      sheet: 'CannonRotor',
      name: 'damage',
      dim: 'standardDmg',
    })
  )
  expect(targetButton().textContent).toMatch(/^Ellen’s target.*Unavailable/)
  expect(
    screen.getByText(/Change it on Ellen’s page or choose another target/)
  ).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Open Ellen in Optimize' })
  ).toBeTruthy()
  expect(button('Optimize').disabled).toBe(true)
}, 60000)

it('keeps the choice, results and the own target through a reload and a backup', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  const first = await renderOptimize(database)
  await search()
  first.unmount()
  const restored = new ZzzDatabase(1, createTestSandboxStorage(), validation)
  importZOOD(
    restored,
    JSON.parse(JSON.stringify(database.exportZOOD())),
    false,
    false
  )
  for (const next of [reload(database), restored]) {
    const { unmount } = await renderOptimize(next)
    expect(targetButton().textContent).toMatch(/^Ellen’s target/)
    expect(screen.getByText(/^From a previous search: Ellen · /)).toBeTruthy()
    expect(screen.getByText(/^Build 1: Ellen’s DMG/)).toBeTruthy()

    // Back to the own target, which is as it was.
    fireEvent.click(targetButton())
    const picker = within(
      await screen.findByRole('dialog', { name: 'Whose target to use' })
    )
    fireEvent.click(
      picker.getByRole('button', { name: 'Use Soukaku’s own target' })
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(targetButton().textContent).toContain('HP')
    expect(button('Add hits')).toBeTruthy()
    expect(next.teams.get(geared)).toEqual(setup().database.teams.get(geared))
    // The results still say whose hit they were for.
    expect(screen.getByText(/^From a previous search: Ellen · /)).toBeTruthy()
    expect(screen.getByText(/^Build 1: Ellen’s DMG/)).toBeTruthy()
    unmount()
  }
}, 60000)

it('shows the own setup on the Setup tab, and says that the search doesn’t use it', async () => {
  const { database } = setup({ chosen: true })
  await renderOptimize(database, false)
  const notice = screen.getByRole('note')
  expect(notice.textContent).toContain(
    'The search uses Ellen’s target and setup'
  )
  expect(
    // Not only "Optimize", which the search button says.
    within(notice).getByText('Open Ellen in Optimize')
  ).toBeTruthy()
  const own = screen.getByRole('group', {
    name: 'Soukaku’s own target with equipped gear',
  })
  expect(own.textContent).toContain('HP')
  const defense = screen.getByRole<HTMLInputElement>('textbox', {
    name: /^Enemy DEF/,
  })
  defense.focus()
  fireEvent.change(defense, { target: { value: '700' } })
  fireEvent.blur(defense)
  expect(database.teams.get(geared)!.enemyDef).toBe(700)
  expect(database.teams.get(dealer)!.enemyDef).toBe(953)
}, 60000)

it('says whose hit a saved or pinned build was found for', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  await renderOptimize(database)
  await search()
  click('Save build 1')
  const name = await screen.findByRole<HTMLInputElement>('textbox', {
    name: 'Name',
  })
  expect(name.value).toMatch(/^Ellen · /)
  fireEvent.change(name, { target: { value: 'For Ellen' } })
  click('Save')
  const from = await screen.findByText(/From a search: Ellen · .*DMG/)
  expect(from).toBeTruthy()
  expect(
    screen.getByText(/^Values are for Ellen’s target, with Ellen’s/)
  ).toBeTruthy()
  const saved = screen.getByRole('group', { name: 'For Ellen' })
  const [{ builds }] = database.generatedBuildList.values
  expect(saved.textContent).toContain(
    `Ellen’s DMG ${valueString(builds[0].value)}`
  )
  click('Compare the other builds with For Ellen')
  expect(
    screen.getByText(
      'Comparing with For Ellen. The search was for Ellen’s target.'
    )
  ).toBeTruthy()

  // The label stays with the own target, for which the values then are.
  await change(() => database.teams.setTargetAgent(geared, undefined))
  await screen.findByText(/From a search: Ellen · .*DMG/)
  expect(
    screen.getByRole('group', { name: 'For Ellen' }).textContent
  ).not.toContain('Ellen’s')
}, 60000)

it('works on a phone', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: /max-width/.test(query),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }))
  const { database } = setup()
  await renderOptimize(database, false)
  // The bar has no room for it, so it is with the other options.
  expect(
    screen.queryByRole('button', { name: 'Use a teammate’s target' })
  ).toBeNull()
  click('Metric and hit mode')
  const picker = await openPicker()
  await row(picker, 'Ellen’s target')
  fireEvent.click(picker.getByRole('button', { name: 'Use Ellen’s target' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(targetButton()))
  expect(targetButton().textContent).toMatch(/^Ellen’s target/)
  expect(
    screen.queryByRole('button', { name: 'Metric and hit mode' })
  ).toBeNull()
}, 60000)

it('compares upgrade candidates by Ellen’s hit', async () => {
  const { database, squads } = setup({ chosen: true })
  await renderOptimize(database)
  click('Upgrade candidates')
  await upgradesChecked(/discs? checked/)
  const now = await dealt(database)
  const basis = screen.getByLabelText('What the numbers use').textContent
  expect(basis).toMatch(/TargetEllen.*Flash Freeze Trimming/)
  expect(basis).toContain(`now ${valueString(now)}`)

  // What the hit gains once Soukaku wears each of the finished discs
  const gains: number[] = []
  for (const { id, slotKey, location } of database.discs.values) {
    if (location) continue
    const other = new ZzzDatabase(1, createTestSandboxStorage(), validation)
    other.storage.copyFrom(database.storage)
    const copy = reload(other)
    copy.discs.set(id, { location: geared })
    expect(copy.chars.get(geared)!.equippedDiscs[slotKey]).toBe(id)
    gains.push((await dealt(copy)) / now - 1)
  }
  gains.sort((a, b) => b - a)
  expect(gains[0]).toBeGreaterThan(0)
  const rows = upgradeRows()
  // Without those that Ellen wears. Soukaku's own aren't at their maximum level.
  expect(rows).toHaveLength(database.discs.keys.length - squads.length)
  const shown = rows.map((row) => row.match(/Gain([+-]?[\d.]+)%/)?.[1])
  expect(shown[0]).toBe(`+${valueString(gains[0], '%', 1).replace('%', '')}`)
}, 60000)

it('says what changes to Soukaku’s build would do for Ellen’s hit', async () => {
  const { database, worn } = setup({ chosen: true })
  // Her Mindscape 4 lowers the RES of the enemy that this hits.
  database.teams.setConditional(
    ...([dealer, geared, 'flyTheFlagHit', geared, null, 1] as const)
  )
  await renderOptimize(database)
  await clickWhatWouldHelp()
  await screen.findByText(/^\d+ changes calculated/, undefined, wait)
  const now = await dealt(database)
  const basis = screen.getByLabelText('What the numbers use').textContent
  expect(basis).toMatch(/TargetEllen.*Flash Freeze Trimming/)
  expect(basis).toContain(`now ${valueString(now)}`)

  /** What the hit gains once Soukaku really has the change */
  async function gainOf(change: (copy: ZzzDatabase) => void) {
    const other = new ZzzDatabase(1, createTestSandboxStorage(), validation)
    other.storage.copyFrom(database.storage)
    const copy = reload(other)
    change(copy)
    const gain = (await dealt(copy)) / now - 1
    expect(gain).toBeGreaterThan(0)
    return `+${valueString(gain, '%', 1)}`
  }
  expect(database.discs.get(worn['6'])!.mainStatKey).not.toBe('atk_')
  expect(changeRow('Slot 6 main stat', 'ATK%')).toBe(
    `ATK%${await gainOf(({ discs }) => discs.set(worn['6'], { mainStatKey: 'atk_' }))}`
  )
  expect(changeRow('Further Mindscapes', 'Mindscape 4')).toMatch(/^Mindscape 4/)
  expect(changeRow('Further Mindscapes', 'Mindscape 4')).toContain(
    await gainOf(({ chars }) => chars.set(geared, { mindscape: 4 }))
  )

  // A W-Engine whose effect is for the whole squad
  const before = JSON.stringify(database.storage.entries)
  const trial = within(
    screen.getByRole('region', { name: 'Try another W-Engine' })
  )
  await act(async () => {
    fireEvent.click(await trial.findByRole('button', { name: /^Choose a/ }))
  })
  const picker = within(
    await screen.findByRole('dialog', { name: 'Select a W-Engine' }, wait)
  )
  await act(async () => {
    fireEvent.click(picker.getByRole('button', { name: '[Reverb] Mark III' }))
  })
  const effect = await trial.findByRole('button', { pressed: false }, wait)
  await act(async () => void fireEvent.click(effect))
  const gain = await gainOf(({ wengines, teams }) => {
    wengines.new({ ...initialWengine('ReverbMarkIII'), location: geared })
    teams.setConditional(
      ...([dealer, 'ReverbMarkIII', 'chainOrUltUsed'] as const),
      ...([geared, null, 1] as const)
    )
  })
  await waitFor(
    () => expect(trial.getByRole('status').textContent).toContain(gain),
    wait
  )
  expect(JSON.stringify(database.storage.entries)).toBe(before)
}, 60000)

it('counts the Bangboo of Ellen’s squad, for what it does for her', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  const { teams, generatedBuildList } = database
  const without = await dealt(database)
  // Another one in the squad that isn't used
  teams.setBangboo(geared, 'Knightboo')
  teams.setBangbooConditional(geared, dealer, 'knightsStar', 1)
  // Snap raises the DMG of whoever triggers it.
  teams.setBangboo(dealer, 'Snap')
  teams.setBangbooConditional(dealer, geared, 'superstar', 1)
  await renderOptimize(database)
  expect(await dealt(database)).toBe(without)
  expect(screen.getByText('Bangboo: Snap, effect off')).toBeTruthy()
  await search()
  const [{ value: before }] = generatedBuildList.values[0].builds
  expect(isPrevious()).toBe(false)

  await change(() =>
    teams.setBangbooConditional(dealer, dealer, 'superstar', 1)
  )
  expect(isPrevious()).toBe(true)
  expect(await dealt(database)).toBeGreaterThan(without)
  expect(screen.getByText('Bangboo: Snap')).toBeTruthy()
  await search()
  const [list] = generatedBuildList.values
  expect(list.bangboo).toEqual({ key: 'Snap', on: true })
  // The same build is the best one, with all of the hit's DMG raised.
  expect(list.builds[0].value / before).toBeCloseTo(
    (await dealt(database)) / without
  )
}, 60000)

it('still names the hits of Ellen’s target in results from before the own one is used', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  database.teams.setTargetHits(dealer, severalHits)
  const first = await renderOptimize(database)
  await search()
  first.unmount()
  database.teams.setTargetAgent(geared, undefined)
  database.teams.setTeammate(geared, null, 0)
  await renderOptimize(reload(database))
  expect(await screen.findByText(/^Build 1: Ellen’s Total DMG/)).toBeTruthy()
  const [shares] = await screen.findAllByRole('list', {
    name: /^Share of each hit/,
  })
  const texts = within(shares)
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent)
  expect(texts).toHaveLength(2)
  for (const text of texts) expect(text).toContain('Flash Freeze Trimming')
}, 60000)

it('lists the changed stats that the Agent whose gear changes has', async () => {
  const { database } = setup()
  const { chars, teams, generatedBuildList } = database
  // Only a Rupture Agent has Sheer Force, so Ellen doesn't.
  const rupture = 'Yixuan'
  chars.getOrCreate(rupture)
  teams.getOrCreate(rupture)
  teams.setTeammate(rupture, dealer, 0)
  teams.setTeammate(dealer, rupture, 1)
  teams.setTargetAgent(rupture, dealer)
  database.dbMeta.set({ optCharKey: rupture })
  const atk = addDisc(database, '6', { mainStatKey: 'atk_', level: 15 })
  generatedBuildList.saveBuild({
    agent: rupture,
    name: 'With ATK',
    gear: { discIds: { '6': atk } as never },
  })
  await renderOptimize(database)
  click('Expand With ATK')
  const details = await screen.findByRole('region', { name: /^With ATK/ }, wait)
  const stats = within(
    await within(details).findByRole('list', { name: /^Changed stats/ })
  )
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent)
  expect(stats).toContainEqual(expect.stringMatching(/^\s*Sheer Force.*→/))
}, 60000)

it('has Ellen’s hit in the list of swaps to make in the game', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database } = setup({ chosen: true })
  // Live Import doesn't accept Lv. 15 discs with two substats.
  for (const [id, { level, substats }] of database.discs.entries) {
    if (level !== 15) continue
    const [flat, crit] = substats
    database.discs.set(id, {
      substats: [
        flat,
        crit,
        { key: 'pen', upgrades: 1 },
        { key: 'anomProf', upgrades: 7 - crit.upgrades },
      ],
    })
  }
  const game = await linkGame(database)
  await renderOptimize(database)
  await search()
  game.connect()
  const [{ builds }] = database.generatedBuildList.values
  click('Show swaps for build 1')
  const swaps = within(await screen.findByRole('dialog'))
  const ellen = await swaps.findByRole('group', { name: 'Ellen’s target' })
  await waitFor(
    () => expect(ellen.textContent).toContain(valueString(builds[0].value)),
    wait
  )
  expect(swaps.queryByRole('group', { name: 'Soukaku' })).toBeNull()
}, 60000)

/** Picks an entry of the menu that a button opens. */
async function pick(opener: string | RegExp, name: string) {
  click(opener)
  const menu = within(await screen.findByRole('menu'))
  fireEvent.click(menu.getByRole('menuitemradio', { name }))
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
}
const group = (name: string | RegExp) =>
  screen.getByRole('group', { name }).textContent
const equippedNow = () => group('Ellen’s target with Soukaku’s equipped gear')
/** Some builds deal the same and only differ in their Anomaly Proficiency. */
function setupTie() {
  const test = setup({ chosen: true })
  const { discs } = test.database
  test.database.optConfigs.set(test.configId, { maxBuildsToShow: 10 })
  const best = discs.values.find(
    ({ slotKey, setKey, location }) =>
      slotKey === '1' && setKey === 'HormonePunk' && !location
  )!
  const twin = discs.new({
    ...best,
    substats: [...best.substats, { key: 'anomProf', upgrades: 4 }],
  })
  return { ...test, twin }
}

it('decides between builds that are equal for Ellen by Energy Regen, or by the stat that the player chooses', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId, twin, worn } = setupTie()
  const results = () => database.generatedBuildList.values[0]
  /** What the discs add: 9 for each roll on S Rank, and 30 for Freedom Blues. */
  const fromDiscs = (ids: Partial<Record<DiscSlotKey, string>>) => {
    const discs = Object.values(ids).map((id) => database.discs.get(id)!)
    const rolls = discs.flatMap(({ substats }) =>
      substats.map(({ key, upgrades }) => (key === 'anomProf' ? upgrades : 0))
    )
    const pieces = discs.filter(({ setKey }) => setKey === 'FreedomBlues')
    return (
      9 * rolls.reduce((sum, count) => sum + count, 0) +
      (pieces.length > 1 ? 30 : 0)
    )
  }
  const first = await renderOptimize(database)
  const energy = equippedNow()!.match(/Energy Regen ([\d.]+)$/)![1]
  expect(Number(energy)).toBeGreaterThan(0)

  await search()
  const [best] = results().builds
  expect(group('Build 1')).toContain(
    `Energy Regen ${valueString(best.secondValue!)}`
  )
  // Others have the same Energy Regen too.
  expect(group('Build 1')).toContain('Tied')
  expect(Object.values(best.discIds)).not.toContain(twin)

  await pick('Second stat: Energy Regen', 'Anomaly Proficiency')
  expect(isPrevious()).toBe(true)
  // Those are still the results of the search for Energy Regen.
  expect(group('Build 1')).toContain('Energy Regen')
  const equipped = Number(
    equippedNow()!.match(/Anomaly Proficiency ([\d.]+)$/)![1]
  )
  await search()
  expect(isPrevious()).toBe(false)
  const { builds, secondStat } = results()
  expect(secondStat).toEqual({ q: 'anomProf', qt: 'final' })
  expect(builds[0].value).toBe(best.value)
  const base = equipped - fromDiscs(worn)
  const shown = builds.map((_, i) =>
    Number(group(`Build ${i + 1}`)!.match(/Anomaly Proficiency ([\d.]+)/)![1])
  )
  expect(shown).toEqual(
    builds.map(({ discIds }) => base + fromDiscs(discIds as typeof worn))
  )
  expect(Object.values(builds[0].discIds)).toContain(twin)
  expect(shown[0]).toBeGreaterThan(
    base + fromDiscs(best.discIds as typeof worn)
  )
  // Only those that agree in both are tied.
  for (const [i, { value }] of builds.entries())
    expect(group(`Build ${i + 1}`)!.includes('Tied'), `build ${i + 1}`).toBe(
      builds.some(
        (other, j) =>
          j !== i &&
          valueString(other.value) === valueString(value) &&
          shown[j] === shown[i]
      )
    )
  // Several were equal for Ellen, but had less of it.
  const equal = builds.filter(({ value }) => value === best.value)
  expect(new Set(shown.slice(0, equal.length)).size).toBeGreaterThan(1)
  click('Equip build 1')
  await waitFor(() =>
    expect(equippedNow()).toContain(`Anomaly Proficiency ${shown[0]}`)
  )
  first.unmount()

  // The stat, its values and the choice are still there after a reload.
  const next = reload(database)
  await renderOptimize(next)
  expect(isPrevious()).toBe(true)
  expect(group('Build 1')).toContain(`Anomaly Proficiency ${shown[0]}`)
  expect(equippedNow()).toContain(`Anomaly Proficiency ${shown[0]}`)
  await pick('Second stat: Anomaly Proficiency', 'None')
  expect(next.optConfigs.get(configId)!.secondStat).toBeNull()
  expect(equippedNow()).not.toContain('Anomaly Proficiency')
  expect(group('Build 1')).toContain(`Anomaly Proficiency ${shown[0]}`)
  await search()
  expect(group('Build 1')).not.toContain('Anomaly Proficiency')
  expect(group('Build 1')).toContain('Tied')
  expect(button('Second stat: None')).toBeTruthy()
}, 120000)

it('takes a value type and an attribute for the second stat', async () => {
  const { database, configId } = setup({ chosen: true })
  await renderOptimize(database)
  await pick('Second stat: Energy Regen', 'DMG Bonus%')
  await pick('DMG Bonus attribute: No attribute', 'Ice')
  await pick('Ice DMG Bonus value type: Final', 'Initial')
  expect(database.optConfigs.get(configId)!.secondStat).toEqual({
    q: 'dmg_',
    qt: 'initial',
    attribute: 'ice',
  })
  expect(equippedNow()).toMatch(/Initial Ice DMG Bonus [\d.]+%$/)
}, 60000)

it('stops a search for another second stat, and leaves the own target without one', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setup({ chosen: true })
  const { optConfigs, teams } = database
  await renderOptimize(database)
  await search()
  click('Optimize')
  await change(() => optConfigs.set(configId, { secondStat: null }))
  expect(
    screen.getByText('Search stopped because the second stat changed.')
  ).toBeTruthy()

  await change(() => teams.setTargetAgent(geared, undefined))
  expect(screen.queryByRole('button', { name: /^Second stat/ })).toBeNull()
  await search()
  expect(database.generatedBuildList.values[0].secondStat).toBeUndefined()
  await change(() => optConfigs.set(configId, { secondStat: undefined }))
  expect(isPrevious()).toBe(false)
  expect(group('Build 1')).not.toContain('Energy Regen')
}, 60000)

it('shows the second stat of saved and pinned builds as it is now', async () => {
  vi.stubGlobal('Worker', SolverWorker)
  const { database, configId } = setupTie()
  database.optConfigs.set(configId, {
    secondStat: { q: 'anomProf', qt: 'final' },
  })
  await renderOptimize(database)
  await search()
  const [{ builds }] = database.generatedBuildList.values
  const text = `Anomaly Proficiency ${builds[0].secondValue}`
  await change(() =>
    database.generatedBuildList.saveBuild({
      agent: geared,
      name: 'Kept',
      gear: builds[0],
    })
  )
  await waitFor(() => expect(group('Kept')).toContain(text), wait)
  click('Compare the other builds with Kept')
  expect(group('Kept')).toContain(text)
  await pick('Second stat: Anomaly Proficiency', 'None')
  expect(group('Kept')).not.toContain('Anomaly Proficiency')
}, 60000)

it('warns when no gear can change Ellen’s hit, until a conditional makes it matter', async () => {
  const { database, configId } = setup({ chosen: true })
  const { teams, optConfigs } = database
  const flag = (value: number) =>
    change(() =>
      teams.setConditional(dealer, geared, 'flyTheFlag', geared, null, value)
    )
  const warning = () =>
    screen.queryByText(/^No gear that this search can use changes Ellen’s/)
  await flag(0)
  await renderOptimize(database)
  await waitFor(() => expect(warning()).toBeTruthy(), wait)
  expect(warning()!.textContent).toMatch(/Only Energy Regen ranks them\.$/)
  // The way to the conditionals: her own are on Ellen's page.
  const alert = within(warning()!.closest<HTMLElement>('[role="alert"]')!)
  expect(
    alert
      .getByRole('link', { name: 'Open Ellen in Optimize' })
      .getAttribute('href')
  ).toBe('/optimize/Ellen')
  await change(() => optConfigs.set(configId, { secondStat: null }))
  expect(warning()!.textContent).not.toContain('ranks them')

  await flag(1)
  await waitFor(() => expect(warning()).toBeNull(), wait)
  await flag(0)
  await waitFor(() => expect(warning()).toBeTruthy(), wait)
  // First the search needs gear at all.
  await change(() => optConfigs.set(configId, { slot4: ['hp_'], levelLow: 15 }))
  expect(button('Optimize').disabled).toBe(true)
  expect(warning()).toBeNull()
  await change(() => optConfigs.set(configId, { slot4: ['atk_'] }))
  await waitFor(() => expect(warning()).toBeTruthy(), wait)
  // The own target asks nothing like that.
  await change(() => teams.setTargetAgent(geared, undefined))
  expect(warning()).toBeNull()
}, 60000)

it('forgets that no gear matters once another target is used', async () => {
  const { database } = setup({ chosen: true })
  const { teams } = database
  teams.setConditional(dealer, geared, 'flyTheFlag', geared, null, 0)
  addThirdTarget(database)
  await renderOptimize(database)
  const warning = () => screen.queryByText(/^No gear that this search/)
  await waitFor(() => expect(warning()).toBeTruthy(), wait)
  // The answer for this hit isn't known yet, even if it is the same again.
  await change(() => teams.setTargetHit(dealer, hit('0')))
  expect(warning()).toBeNull()
  await waitFor(() => expect(warning()).toBeTruthy(), wait)

  // This one gets ATK from Soukaku's gear.
  await change(() => teams.setTargetAgent(geared, third))
  expect(targetButton().textContent).toMatch(/^Astra Yao’s target/)
  expect(warning()).toBeNull()
}, 60000)

it('compares the value of a target only with that of the same Agent', async () => {
  const { database } = setup({ chosen: true })
  const { teams } = database
  teams.setTargetHit(dealer, atkTarget)
  addThirdTarget(database)
  await renderOptimize(database)
  const tile = () => group(/’s target with Soukaku’s equipped gear$/)
  await change(() =>
    teams.setConditional(dealer, geared, 'flyTheFlag', geared, null, 0)
  )
  expect(tile()).toMatch(/^Ellen’s.*since the last change/)
  await change(() => teams.setTargetAgent(geared, third))
  expect(tile()).toMatch(/^Astra Yao’s.*ATK/)
  expect(tile()).not.toContain('since the last change')
}, 60000)

it('warns when no gear can raise a stat of Ellen from 0', async () => {
  const { database } = setup({ chosen: true })
  database.teams.setTargetHit(dealer, {
    sheet: 'stat',
    name: 'pen_',
    dim: 'final',
  })
  await renderOptimize(database)
  expect(group('Ellen’s target with Soukaku’s equipped gear')).toMatch(
    /PEN Ratio0(\.0)?%/
  )
  await screen.findByText(/^No gear that this search/, undefined, wait)
}, 60000)

it('opens the set conditionals from the warning', async () => {
  const { database } = setup({ chosen: true })
  await change(() =>
    database.teams.setConditional(
      ...([dealer, geared, 'flyTheFlag', geared, null, 0] as const)
    )
  )
  for (const slot of ['1', '2', '3', '5'] as const)
    addDisc(database, slot, { setKey: 'AstralVoice', level: 15 })
  await renderOptimize(database)
  const text = await screen.findByText(/^No gear that this/, undefined, wait)
  const alert = text.closest<HTMLElement>('[role="alert"]')!
  fireEvent.click(
    within(alert).getByRole('button', { name: 'Set conditionals' })
  )
  await screen.findByRole('dialog', { name: 'Set conditionals' })
  await change(() =>
    database.teams.setConditional(
      ...([dealer, 'AstralVoice', 'astral', geared, null, 3] as const)
    )
  )
  await waitFor(
    () => expect(screen.queryByText(/^No gear that/)).toBeNull(),
    wait
  )
}, 60000)

it.each([
  ['one hit', [{ ref: hit('2'), count: 1 }], /^This hit deals no/],
  ['several hits', severalHits, /^These hits deal no/],
])(
  'leaves %s of 0 to the warning that there is already',
  async (_, hits, text) => {
    const { database } = setup({ chosen: true })
    database.teams.setTargetHits(dealer, hits)
    // Nothing gets through this much RES.
    database.teams.setTargetSettings(dealer, {
      enemyStats: [{ tag: { q: 'res_' }, value: 100 }],
    })
    await renderOptimize(database)
    await screen.findByText(text, undefined, wait)
    // Longer than the check waits
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)))
    expect(screen.queryByText(/^No gear that this/)).toBeNull()
  },
  60000
)

import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacterContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { recommendedTarget } from '@genshin-optimizer/zzz/formula'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Suspense } from 'react'
import { beforeAll, expect, it } from 'vitest'
import { testDatabaseContext } from '../../../../../tools/testing/testDatabaseContext'
import evelyn from '../../../dm-localization/assets/locales/en/char_Evelyn_gen.json'
import phoenix from '../../../dm-localization/assets/locales/en/char_Phoenix_gen.json'
import sunna from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import vivian from '../../../dm-localization/assets/locales/en/char_Vivian_gen.json'
import evelynLabels from '../../../localization/assets/locales/en/char_Evelyn.json'
import phoenixLabels from '../../../localization/assets/locales/en/char_Phoenix.json'
import labels from '../../../localization/assets/locales/en/char_Sunna.json'
import vivianLabels from '../../../localization/assets/locales/en/char_Vivian.json'
import optimize from '../../../localization/assets/locales/en/page_optimize.json'
import sheet from '../../../localization/assets/locales/en/sheet.json'
import { HitOptions } from './HitOptions'
import { OptSelector } from './OptSelector'

beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Phoenix', phoenixLabels)
  i18n.addResourceBundle('en', 'char_Phoenix_gen', phoenix)
  i18n.addResourceBundle('en', 'char_Vivian', vivianLabels)
  i18n.addResourceBundle('en', 'char_Vivian_gen', vivian)
  i18n.addResourceBundle('en', 'char_Evelyn', evelynLabels)
  i18n.addResourceBundle('en', 'char_Evelyn_gen', evelyn)
  i18n.addResourceBundle('en', 'char_Sunna', labels)
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'page_optimize', optimize)
  i18n.addResourceBundle('en', 'sheet', sheet)
})

function Score() {
  return <output>{useEquippedOptTargetValue()}</output>
}

const Options = () => (
  <HitOptions hit={useResolvedOptTarget().hits[0]} index={0} />
)

function Team() {
  const character = useCharacterContext()!
  const team = useTeam(character.key)!
  return (
    <CharCalcProvider
      character={character}
      team={team}
      discIds={character.equippedDiscs}
    >
      <ResolvedOptTargetProvider team={team}>
        <OptSelector onEditHits={() => {}} onChooseAgent={() => {}} />
        <Options />
        <Score />
      </ResolvedOptTargetProvider>
    </CharCalcProvider>
  )
}

function open(database: ZzzDatabase, key: CharacterKey) {
  const character = database.chars.get(key)!
  return render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider value={testDatabaseContext(database)}>
        <CharacterContext.Provider value={character}>
          <TagContext.Provider
            value={{ src: key, dst: key, preset: 'preset0' }}
          >
            <Suspense fallback={null}>
              <Team />
            </Suspense>
          </TagContext.Provider>
        </CharacterContext.Provider>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
}

/** Opens the target picker and returns its search field */
async function openPicker() {
  fireEvent.click(
    await screen.findByRole(
      'button',
      { name: /^Recommended/ },
      { timeout: 10000 }
    )
  )
  return screen.findByRole('combobox', { expanded: true }, { timeout: 10000 })
}

/** Every target in the list, without the choices of the category menu */
const targets = () =>
  within(screen.getByRole('listbox')).queryAllByRole('option')

/** The options in their own categories, without the recommended one on top */
function listed() {
  const pinned = within(screen.getByRole('group', { name: 'Recommended' }))
  return targets().filter((option) => option !== pinned.getByRole('option'))
}

it('uses the recommended target without saving it until the player picks one', async () => {
  const key = 'Evelyn'
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage)
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  const ref = () => database.teams.get(key)?.frames[0].ref

  const view = open(database, key)
  await openPicker()
  expect(Number(screen.getByRole('status').textContent)).toBeGreaterThan(0)
  expect(ref()).toBeUndefined()

  const pinned = within(
    screen.getByRole('group', { name: 'Recommended' })
  ).getByRole('option')
  expect(pinned.getAttribute('aria-selected')).toBe('true')
  expect(pinned.textContent).toContain(optimize.recommendedReason.Evelyn)
  expect(targets()[0]).toBe(pinned)
  const label = pinned.firstElementChild!.textContent
  expect(
    listed().filter((option) => option.firstElementChild?.textContent === label)
  ).toHaveLength(1)

  // Picking the recommended target counts as choosing it
  fireEvent.click(pinned)
  expect(ref()).toEqual(recommendedTarget(key))
  expect(screen.getByRole('button', { name: /^Target / })).toBeTruthy()
  view.unmount()

  open(new ZzzDatabase(1, storage), key)
  expect(screen.getByRole('button', { name: /^Target / })).toBeTruthy()
}, 20000)

it('saves the target when the player changes the metric of the recommended one', async () => {
  const key = 'Anby'
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)

  open(database, key)
  await screen.findByRole('button', { name: /^Recommended/ })
  fireEvent.click(screen.getByRole('button', { name: 'DMG' }))
  expect(database.teams.get(key)?.frames[0].ref).toEqual({
    ...recommendedTarget(key),
    dim: 'standardDmg',
  })
  expect(screen.getByRole('button', { name: /^Target / })).toBeTruthy()
}, 20000)

it('has a reason for every Agent’s recommended target', () => {
  expect(Object.keys(optimize.recommendedReason).sort()).toEqual(
    [...allCharacterKeys].sort()
  )
})

it('saves the recommended metric from search too, and keeps a chosen one', async () => {
  const key = 'Anby'
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  const ref = () => database.teams.get(key)?.frames[0].ref
  const { name } = recommendedTarget(key)

  open(database, key)
  const search = await openPicker()
  fireEvent.change(search, { target: { value: 'ex special' } })
  expect(targets()[0].textContent).toMatch(/Daze$/)
  fireEvent.keyDown(search, { key: 'Enter' })
  expect(ref()).toEqual(recommendedTarget(key))

  // Reopening and pressing Enter changes nothing
  const chosen = { sheet: key, name, dim: 'standardDmg' } as const
  act(() => database.teams.setTargetHit(key, chosen))
  fireEvent.click(screen.getByRole('button', { name: /^Target / }))
  const [pinned] = targets()
  expect(pinned.textContent).toContain(optimize.recommendedReason.Anby)
  expect(pinned.getAttribute('aria-selected')).toBe('false')
  fireEvent.keyDown(screen.getByRole('combobox', { expanded: true }), {
    key: 'Enter',
  })
  expect(ref()).toEqual(chosen)
}, 20000)

it('pins the recommended target only while every category is listed', async () => {
  const key = 'Evelyn'
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)

  open(database, key)
  const search = await openPicker()
  const pinned = () => screen.queryByRole('group', { name: 'Recommended' })
  fireEvent.change(search, { target: { value: 'recommended' } })
  expect(targets()).toEqual([])
  fireEvent.change(search, { target: { value: '' } })
  expect(pinned()).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Target category'), {
    target: { value: 'chain' },
  })
  expect(targets().length).toBeGreaterThan(0)
  expect(pinned()).toBeNull()
}, 20000)

// Lv1, Core 0, no gear. stats/Data/Characters/{Billy,Piper,Sunna}.json:5–8,
// formula/src/util.ts:93 and HakushinData c89ce79 character/1491.json:1569,1679,1703.
it.each([
  ['Billy', 'Sunna', 'Piper', 113 * 3.5 * 1.5],
  ['Piper', 'Sunna', 'Billy', 109 * 5.4 * 2.3 * 1.5],
  ['Sunna', 'Billy', 'Piper', 108 * 3.5 * 1.5324 * 1.5],
] as const)(
  'picks %s’s Cat’s Gaze and keeps its score through reordering and reload',
  async (key, first, second, expected) => {
    const storage = new SandboxStorage()
    const database = new ZzzDatabase(1, storage)
    const { chars, teams } = database
    for (const member of [key, first, second]) {
      chars.getOrCreate(member)
      chars.set(member, { level: 1, promotion: 0, core: 0 })
    }
    chars.set('Sunna', { mindscape: 6 })
    teams.getOrCreate(key)
    teams.set(key, { enemyDef: 0 })
    teams.setTeammate(key, first, 0)
    teams.setTeammate(key, second, 1)
    teams.setTargetSettings(key, { critMode: 'nonCrit' })
    teams.setConditional(key, 'Sunna', 'focusedCreation', 'Sunna', null, 1)

    const view = open(database, key)
    const search = await openPicker()
    fireEvent.change(search, { target: { value: 'gaze' } })
    fireEvent.click(screen.getByRole('option', { name: /Cat’s Gaze/ }))
    function check() {
      expect(screen.getByRole('button', { name: /Cat’s Gaze/ })).toBeTruthy()
      expect(Number(screen.getByRole('status').textContent)).toBeCloseTo(
        expected
      )
    }
    check()
    act(() =>
      teams.set(key, {
        teammates: [key, second, first].map((characterKey) => ({
          characterKey,
        })),
      })
    )
    check()
    view.unmount()
    const saved = new ZzzDatabase(1, storage)
    expect(saved.teams.get(key)?.frames[0].ref).toEqual({
      sheet: key,
      name: 'catsGaze',
      dim: 'standardDmg',
    })
    open(saved, key)
    check()
  },
  20000
)

// #402, #403 and #411. Lv1, Core 0, no gear, 0 DEF. The multipliers are from 3.4
// char_<Agent>_gen.json; Vivian's are 3.07% and 0.37% per 10 AP at Core 0.
// stats/Data/Characters/<Agent>.json supply ATK and AP. Phoenix's Core
// Passive adds 43 AP to their own only (3.4 char_Phoenix_gen.json core), and
// Vivian's Additional Ability adds 12% to Corruption next to Piper.
const phoenixSource = {
  owner: 'Phoenix',
  // M4's Abloom is locked at M0
  settings: ['basicAbloom', 'ultAbloom', 'm4Abloom'],
  hit: 'basicAbloomDmg',
  labels: ['Phoenix: Basic Attack Abloom DMG', 'Phoenix: Ultimate Abloom DMG'],
} as const
const vivianSource = {
  owner: 'Vivian',
  settings: ['abloom'],
  hit: 'coreAbloomDmg',
  labels: ['Vivian: Core Passive Abloom DMG'],
} as const
it.each([
  { key: 'Phoenix', ...phoenixSource, expected: 126 * 2.25 * 1.61 },
  { key: 'Piper', ...phoenixSource, expected: 109 * 2.25 * 1.18 },
  {
    key: 'Vivian',
    ...vivianSource,
    expected: 127 * 0.625 * 0.0307 * 11.8 * 1.18 * 1.12,
  },
  {
    key: 'Piper',
    ...vivianSource,
    expected: 109 * 7.13 * 0.0037 * 11.8 * 1.18,
  },
] as const)(
  'picks $owner’s $hit on $key’s page and keeps it after a reload',
  async ({ key, owner, settings, hit, labels, expected }) => {
    const [name] = labels
    const mate: CharacterKey = key === owner ? 'Piper' : owner
    const storage = new SandboxStorage()
    const database = new ZzzDatabase(1, storage)
    const { chars, teams } = database
    for (const member of [key, mate]) {
      chars.getOrCreate(member)
      chars.set(member, { level: 1, promotion: 0, core: 0 })
    }
    teams.getOrCreate(key)
    teams.set(key, { enemyDef: 0 })
    teams.setTeammate(key, mate, 0)
    teams.setTargetSettings(key, { critMode: 'nonCrit' })
    const set = (setting: string, value: number) =>
      teams.setConditional(key, owner, setting, owner, null, value)
    for (const setting of settings) set(setting, 1)

    const view = open(database, key)
    await openPicker()
    const options = listed()
      .map((option) => option.firstElementChild?.textContent ?? '')
      .filter((name) => name.includes('Abloom'))
    expect(options).toEqual(labels)
    fireEvent.click(screen.getByRole('option', { name }))

    const label = new RegExp(`^Target ${name}`)
    const score = () => Number(screen.getByRole('status').textContent)
    const picked = score()
    expect(screen.getByRole('button', { name: label })).toBeTruthy()
    expect(picked).toBeCloseTo(expected)
    view.unmount()

    const saved = new ZzzDatabase(1, storage)
    expect(saved.teams.get(key)?.frames[0].ref).toEqual({
      sheet: owner,
      name: hit,
      dim: 'anomalyDmg',
    })
    open(saved, key)
    expect(screen.getByRole('button', { name: label })).toBeTruthy()
    expect(score()).toBe(picked)

    // Without the trigger the target stays saved, but there is nothing to score
    act(() =>
      saved.teams.setConditional(key, owner, settings[0], owner, null, 0)
    )
    expect(
      screen.getByRole('button', { name: new RegExp(`Unavailable.*${name}`) })
    ).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('')
  },
  20000
)

// #480. The hit has a skill type but no generated ability, so its title comes
// from Evelyn's sheet
it('finds and picks Evelyn’s Mindscape 6 follow-up by its title', async () => {
  const key = 'Evelyn'
  const database = new ZzzDatabase(1, new SandboxStorage())
  const { chars, teams } = database
  chars.getOrCreate(key)
  chars.set(key, { mindscape: 6 })
  teams.getOrCreate(key)

  open(database, key)
  const search = await openPicker()
  fireEvent.change(search, { target: { value: 'garrote follow-up' } })
  fireEvent.click(
    screen.getByRole('option', { name: evelynLabels.m6_follow_up_dmg })
  )

  expect(teams.get(key)?.frames[0].ref).toEqual({
    sheet: key,
    name: 'm6_follow_up_dmg_',
    dim: 'standardDmg',
  })
  expect(
    screen.getByRole('button', {
      name: `Target ${evelynLabels.m6_follow_up_dmg}`,
    })
  ).toBeTruthy()
}, 20000)

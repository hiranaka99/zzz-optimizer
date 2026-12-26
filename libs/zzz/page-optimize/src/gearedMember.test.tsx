import { SandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap, valueString } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscMainStatKey,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type BuildGear,
  type FormulaRef,
  initialWengine,
  type TargetHit,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  DatabaseContext,
  useCharacter,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { own, Read } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { calculateAgent } from '@genshin-optimizer/zzz/formula-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import type { ISubstat } from '@genshin-optimizer/zzz/schema'
import { createBuildSolver } from '@genshin-optimizer/zzz/solver'
import { theme } from '@genshin-optimizer/zzz/theme'
import { GearMoveProvider } from '@genshin-optimizer/zzz/ui/gear-move'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { Suspense, useRef, useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import discNames from '../../dm-localization/assets/locales/en/discNames_gen.json'
import page_optimize from '../../localization/assets/locales/en/page_optimize.json'
import { Optimize } from './Optimize'
import { EquipSession } from './Optimize/EquipSession'
import { type OptTargetHandle, OptTargetRow } from './OptTargetRow'
import { SearchButton } from './SearchControls'
import { SetupProvider } from './SetupProvider'
import { createSearch } from './search'
import { SearchContext } from './useSearch'

// Soukaku's gear changes in the setup of Ellen, with Astra Yao as the third
// member. All three have a core passive or gear that adds to Ellen's damage.
const geared = 'Soukaku'
const owner = 'Ellen'
const third = 'AstraYao'

beforeEach(() => {
  vi.stubGlobal('Worker', SolverWorker)
  i18n.addResourceBundle('en', 'page_optimize', page_optimize)
  i18n.addResourceBundle('en', 'discNames_gen', discNames)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const hit = (name: string): FormulaRef => ({
  sheet: owner,
  name: `BasicAttackFlashFreezeTrimming_${name}`,
  dim: 'standardDmg',
})
const oneHit: TargetHit[] = [{ ref: hit('2'), count: 1 }]
const severalHits: TargetHit[] = [
  { ref: hit('2'), count: 3, stunned: true },
  { ref: hit('0'), count: 2, stunned: false },
]

function setup(hits: TargetHit[]) {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, discs, teams, wengines, optConfigs } = database
  const wengine = (key: WengineKey, location: CharacterKey | '' = '') =>
    wengines.new({ ...initialWengine(key), level: 60, location })
  const disc = (
    slotKey: DiscSlotKey,
    setKey: DiscSetKey,
    location: CharacterKey | '' = '',
    mainStatKey: DiscMainStatKey = discSlotToMainStatKeys[slotKey][0],
    level = 15
  ) =>
    discs.new({
      slotKey,
      setKey,
      rarity: 'S',
      level,
      mainStatKey,
      substats: [
        // Uneven, so that few builds are equal.
        { key: 'atk_', upgrades: 1 + (discs.keys.length % 3) },
        { key: 'atk', upgrades: 1 + (discs.keys.length % 4) },
      ].filter(({ key }) => key !== mainStatKey) as ISubstat[],
      location,
      lock: false,
      trash: false,
    })
  for (const key of [geared, owner, third] as const) chars.getOrCreate(key)

  teams.getOrCreate(owner)
  teams.setTeammate(owner, geared, 0)
  teams.setTeammate(owner, third, 1)
  teams.setTargetHits(owner, hits)
  teams.setConditional(owner, geared, 'flyTheFlag', geared, null, 1)
  teams.setConditional(owner, third, 'graceful_andante', third, null, 1)

  // Soukaku's own setup, which isn't used. She is alone in it.
  teams.getOrCreate(geared)
  teams.setTargetHit(geared, { sheet: 'stat', name: 'hp', dim: 'final' })
  const configId = optConfigs.new({
    optWengine: true,
    useEquipped: true,
    useEquippedWengine: true,
    wEngineTypes: ['support'],
    allowRainbow: true,
    levelLow: 0,
    maxBuildsToShow: 10,
  })
  teams.setTeammateOptConfigId(geared, geared, configId)

  const worn = {
    wengineId: wengine('BashfulDemon', geared),
    discIds: objKeyMap(allDiscSlotKeys, (slot) =>
      disc(slot, 'FreedomBlues', geared, undefined, 0)
    ),
  }
  // A search would love these, but they belong to the squad.
  for (const key of [owner, third] as const) {
    for (const slot of ['4', '5', '6'] as const)
      disc(slot, 'HormonePunk', key, 'atk_')
  }
  wengine('DeepSeaVisitor', owner)
  wengine('ElegantVanity', third)
  // What nobody wears: a W-Engine, a set with an effect for the squad, and ATK
  wengine('KaboomTheCannon')
  for (const slot of ['1', '2', '3', '4'] as const) disc(slot, 'AstralVoice')
  disc('6', 'HormonePunk', '', 'atk_')

  return { storage, database, configId, worn }
}

/** What Ellen deals, and Soukaku's ATK, once Soukaku wears a build */
async function wearing(storage: SandboxStorage, gear: BuildGear) {
  const copy = new SandboxStorage()
  copy.copyFrom(storage)
  const database = new ZzzDatabase(1, copy, validation)
  for (const id of [...Object.values(gear.discIds)])
    database.discs.set(id!, { location: geared })
  database.wengines.set(gear.wengineId!, { location: geared })
  const atk = (agent: CharacterKey) =>
    new Read({ ...own.final.atk.tag, src: agent, dst: agent }, undefined)
  const { calc, value } = (await calculateAgent(database, owner))!
  const alone = (await calculateAgent(database, geared))!
  return {
    value: value!,
    atk: calc.compute(atk(geared)).val,
    atkAlone: alone.calc.compute(atk(geared)).val,
  }
}

function Page({ database }: { database: ZzzDatabase }) {
  const character = useCharacter(geared)!
  const team = useTeam(owner)!
  const [search] = useState(() =>
    createSearch({
      database,
      characterKey: geared,
      solver: createBuildSolver(),
    })
  )
  const targetRef = useRef<OptTargetHandle>(null)
  return (
    <GearMoveProvider agent={geared}>
      <EquipSession agent={geared}>
        <SetupProvider character={character} team={team}>
          <SearchContext.Provider value={search}>
            <OptTargetRow targetRef={targetRef} />
            <SearchButton tab="optimize" onStart={search.start} />
            <Optimize
              active
              buildsHeading={null}
              targetRef={targetRef}
              openSetup={() => {}}
            />
          </SearchContext.Provider>
        </SetupProvider>
      </EquipSession>
    </GearMoveProvider>
  )
}

async function open(database: ZzzDatabase) {
  render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <MemoryRouter>
          <Suspense fallback={null}>
            <Page database={database} />
          </Suspense>
        </MemoryRouter>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
  await screen.findByRole('button', { name: 'Disc filters' })
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const row = (name: string) => screen.getByRole('group', { name })
const isPrevious = () => !!screen.queryByText(/^From a previous search/)

describe.each([
  ['one hit', oneHit],
  ['several hits', severalHits],
])('a member’s gear for %s of the Agent whose setup is used', (_, hits) => {
  async function start() {
    const state = setup(hits)
    const { database, configId } = state
    await open(database)
    const results = () =>
      database.generatedBuildList.get(
        database.optConfigs.get(configId)!.generatedBuildListId
      )
    const search = async () => {
      const last = results()
      click('Optimize')
      await waitFor(() => expect(results()).not.toBe(last), { timeout: 20000 })
      await screen.findByText(/builds? found/)
      return results()!
    }
    return { ...state, search }
  }

  it('values each build as if it were equipped, and leaves the other gear alone', async () => {
    const { storage, database, worn, search } = await start()
    const others = [
      ...database.discs.values,
      ...database.wengines.values,
    ].flatMap(({ id, location }) =>
      location === owner || location === third ? [id] : []
    )
    const { builds, critMode, conditionals } = await search()
    expect(builds.length).toBeGreaterThan(3)
    expect(critMode).toBe('avg')
    expect(conditionals?.map(({ condKey }) => condKey)).toEqual(
      expect.arrayContaining(['flyTheFlag', 'graceful_andante'])
    )
    const scores: number[] = []
    for (const build of builds) {
      const pieces = [build.wengineId, ...Object.values(build.discIds)]
      expect(pieces.some((id) => others.includes(id!))).toBe(false)
      const { value } = await wearing(storage, build)
      expect(build.value / value).toBeCloseTo(1, 9)
      scores.push(value)
      if (hits.length > 1)
        expect(
          build.hitValues!.reduce((a, b) => a + b) / build.value
        ).toBeCloseTo(1, 9)
    }
    const equipped = await wearing(storage, worn)
    expect(scores[0]).toBeGreaterThan(equipped.value)

    // The page says the same, for the equipped gear and between two builds.
    expect(row('Build 1').textContent).toContain(
      `vs equipped (${valueString(equipped.value)})`
    )
    expect(isPrevious()).toBe(false)
    act(() => {
      database.generatedBuildList.saveBuild({
        agent: geared,
        name: 'Mine',
        gear: builds[2],
      })
    })
    // Its W-Engine's sheet may still be loading.
    await waitFor(() =>
      expect(row('Mine').textContent).toContain(valueString(scores[2]))
    )
    click('Compare the other builds with Mine')
    await waitFor(() =>
      expect(row('Build 1').textContent).toContain(
        `vs Mine (${valueString(scores[2])})`
      )
    )

    // The details have the stats of the Agent whose gear changes.
    click('Compare with equipped')
    click('Expand build 1')
    const details = await screen.findByRole('region', {
      name: /^Build 1/,
    })
    const [before, after] = [
      equipped.atk,
      (await wearing(storage, builds[0])).atk,
    ].map((atk) => valueString(atk))
    expect(before).not.toBe(after)
    await waitFor(() =>
      expect(
        within(details)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toContainEqual(expect.stringContaining(`${before} → ${after}`))
    )
  }, 60000)

  it('limits the member’s own stat to its value in the setup that is used', async () => {
    const { storage, database, configId, search } = await start()
    // A second stat would fill the list with other equal builds, which can leave
    // out the one with the most ATK.
    act(() => {
      database.optConfigs.set(configId, { secondStat: null })
    })
    const free = await search()
    const stats = await Promise.all(
      free.builds.map((build) => wearing(storage, build))
    )
    const highest = Math.max(...stats.map(({ atk }) => atk))
    // Astra Yao raises it, so no build reaches this in Soukaku's own setup.
    const value = Math.max(...stats.map(({ atkAlone }) => atkAlone)) + 1
    expect(value).toBeLessThan(highest)
    // Soukaku's gear can lower her ATK below what she has with the best build.
    const limit = (value: number) =>
      act(() => {
        database.optConfigs.set(configId, {
          statFilters: [
            {
              tag: { q: 'atk', qt: 'final' },
              value,
              isMax: false,
              disabled: false,
            },
          ],
        })
      })
    limit(value)
    expect((await search()).builds.length).toBeGreaterThan(0)
    limit(highest - 0.01)
    const { builds } = await search()
    expect(builds.length).toBeGreaterThan(0)
    expect(builds.length).toBeLessThan(free.builds.length)
    for (const build of builds)
      expect((await wearing(storage, build)).atk).toBeGreaterThan(
        highest - 0.01
      )
  }, 60000)

  it('sets a conditional of a set that the member doesn’t wear yet in that setup', async () => {
    const { storage, database, search } = await start()
    await search()
    const before = new SandboxStorage()
    before.copyFrom(storage)
    const saved = JSON.stringify(database.teams.get(geared))

    click(/^Set conditionals/)
    const dialog = await screen.findByRole('dialog')
    const heading = await within(dialog).findByText('Astral Voice')
    const card = heading.closest<HTMLElement>('.MuiCard-root')!
    fireEvent.change(within(card).getByRole('slider'), {
      target: { value: 3 },
    })
    expect(database.teams.get(owner)!.frames[0].conditionals).toContainEqual({
      sheet: 'AstralVoice',
      condKey: 'astral',
      src: geared,
      dst: null,
      condValue: 3,
    })
    expect(JSON.stringify(database.teams.get(geared))).toBe(saved)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(isPrevious()).toBe(true)
    expect(button(/^Set conditionals/).textContent).toContain('1')

    const { builds } = await search()
    const [best] = builds
    for (const slot of ['1', '2', '3', '4'] as const)
      expect(database.discs.get(best.discIds[slot]!)!.setKey).toBe(
        'AstralVoice'
      )
    const { value } = await wearing(storage, best)
    expect(best.value / value).toBeCloseTo(1, 9)
    expect(value).toBeGreaterThan((await wearing(before, best)).value * 1.1)
  }, 60000)

  it('marks results as previous only after a change of the setup that is used', async () => {
    const { database, search } = await start()
    const { chars, discs, teams } = database
    await search()
    act(() => {
      teams.setTeammate(geared, third, 0)
      teams.setTargetSettings(geared, { critMode: 'crit' })
      teams.setTargetHit(geared, { sheet: 'stat', name: 'atk', dim: 'final' })
      teams.setConditional(geared, geared, 'flyTheFlag', geared, null, 1)
      teams.set(geared, { enemyDef: 1 })
    })
    expect(isPrevious()).toBe(false)
    const changes = [
      () => teams.setTargetSettings(owner, { critMode: 'crit' }),
      () => teams.set(owner, { enemyDef: 1 }),
      () => teams.setConditional(owner, geared, 'flyTheFlag', geared, null, 0),
      () => teams.setBonusStat(owner, { q: 'atk', qt: 'combat' }, 9, false),
      () => teams.setTargetHit(owner, hit('1')),
      () => chars.set(third, { level: 1, promotion: 0 }),
      () => discs.set(chars.get(owner)!.equippedDiscs['5']!, { location: '' }),
    ]
    for (const [i, change] of changes.entries()) {
      act(() => {
        change()
      })
      expect(isPrevious(), `change ${i}`).toBe(true)
      await search()
      expect(isPrevious(), `search ${i}`).toBe(false)
    }
  }, 120000)
})

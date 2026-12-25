import { SandboxStorage } from '@genshin-optimizer/common/database'
import { valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalsDisplay,
  ConditionalValuesContext,
  DocumentDisplay,
  FieldsDisplay,
  SetConditionalContext,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useDatabaseContext,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { enemy, own, recommendedTarget } from '@genshin-optimizer/zzz/formula'
import * as Dialyn from '@genshin-optimizer/zzz/formula/meta/char/Dialyn'
import * as Remielle from '@genshin-optimizer/zzz/formula/meta/char/Remielle'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { theme } from '@genshin-optimizer/zzz/theme'
import { CompactDiscCard } from '@genshin-optimizer/zzz/ui/disc'
import { statHighlightScope } from '@genshin-optimizer/zzz/ui/highlight'
import { CompactWengineCard } from '@genshin-optimizer/zzz/ui/wengine'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react'
import { Profiler, type ReactNode, Suspense, useEffect, useState } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import anby from '../../../dm-localization/assets/locales/en/char_Anby_gen.json'
import aria from '../../../dm-localization/assets/locales/en/char_Aria_gen.json'
import lucia from '../../../dm-localization/assets/locales/en/char_Lucia_gen.json'
import remielle from '../../../dm-localization/assets/locales/en/char_Remielle_gen.json'
import sunna from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import yidhari from '../../../dm-localization/assets/locales/en/char_Yidhari_gen.json'
import zhao from '../../../dm-localization/assets/locales/en/char_Zhao_gen.json'
import ariaLabels from '../../../localization/assets/locales/en/char_Aria.json'
import luciaLabels from '../../../localization/assets/locales/en/char_Lucia.json'
import english from '../../../localization/assets/locales/en/char_Remielle.json'
import sunnaLabels from '../../../localization/assets/locales/en/char_Sunna.json'
import yidhariLabels from '../../../localization/assets/locales/en/char_Yidhari.json'
import zhaoLabels from '../../../localization/assets/locales/en/char_Zhao.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { refFromJoinedRow } from '../catalogListing'
import { DiscSheetDisplay } from '../disc/components'
import { addSourceNames, hitTag, openRenderedPanel } from '../formulaTestUtils'
import {
  ResolvedOptTargetProvider,
  useCharCatalogRows,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '../hooks'
import { OptTargetSelectedLabel } from '../optTargetDisplay'
import { useTeammateBuffDisplayData } from '../teammate'
import { loadTeamSheets } from '../teamSheets'
import { BuildCalcProvider, CharCalcProvider } from './CharCalcProvider'
import { CharStatsDisplay } from './CharStatsDisplay'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { incompleteCharSheets } from './incompleteSheets'
import { useLuminizeTargetNotices } from './OrdinaryLuminizeStatus'

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
})
afterAll(() => {
  vi.unstubAllGlobals()
})

function setup(
  key: CharacterKey = 'Anby',
  storage = new SandboxStorage(),
  listId?: string
) {
  // This fixture mounts the calculator directly, bypassing ValidatedTeams.
  const database = new ZzzDatabase(1, storage, validation)
  const character = database.chars.getOrCreate(key)
  const build = database.generatedBuildList.get(listId)?.builds[0]
  database.teams.getOrCreate(key)
  const tag = { src: key, dst: key, preset: 'preset0' } as const
  function TeamProvider({ children }: { children: ReactNode }) {
    const character = useCharacter(key)!
    const team = useTeam(key)!
    return (
      <CharCalcProvider
        character={character}
        team={team}
        wengineId={build ? build.wengineId : character.equippedWengine}
        discIds={build?.discIds ?? character.equippedDiscs}
      >
        <CharacterContext.Provider value={character}>
          <ResolvedOptTargetProvider team={team}>
            {children}
          </ResolvedOptTargetProvider>
        </CharacterContext.Provider>
      </CharCalcProvider>
    )
  }
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <TagContext.Provider value={tag}>
          <Suspense fallback={null}>
            <TeamProvider>{children}</TeamProvider>
          </Suspense>
        </TagContext.Provider>
      </DatabaseContext.Provider>
    )
  }
  return { database, wrapper, character }
}

function TeamBuffs({ teammateKey }: { teammateKey: CharacterKey }) {
  const { kitDocuments } = useTeammateBuffDisplayData({
    teammateKey,
    mindscape: useCharacter(teammateKey)?.mindscape ?? 0,
    sets: {},
    wengine: undefined,
  })
  return kitDocuments.map((document, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: fixed teammate sheet order
    <DocumentDisplay key={index} document={document} />
  ))
}

// 3.4 char_Aria_gen.json:221–227. At 10s, Collaborative Stage adds 3s
// to Nicole’s Corruption, taking Ether Disorder from 450% to 825%.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L151-L187
it('updates Nicole’s equipped Ether Disorder score and Aria’s teammate card together', async () => {
  await loadTeamSheets(['Nicole', 'Aria'], [])
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  const { database, wrapper } = setup('Nicole')
  const { teams, chars } = database
  chars.getOrCreate('Aria')
  teams.setFrame0('Nicole', {
    ref: { sheet: 'Nicole', name: 'disorderDmgInst_ether', dim: 'anomalyDmg' },
  })
  teams.setFrameConditional(
    'Nicole',
    0,
    'anomaly',
    'anomTimePassed',
    'Nicole',
    null,
    10
  )
  const { result } = renderHook(() => useEquippedOptTargetValue(), { wrapper })
  const expired = result.current!
  expect(expired).toBeGreaterThan(0)
  act(() => teams.setTeammate('Nicole', 'Aria', 0))
  expect(result.current).toBeCloseTo((expired * 825) / 450, 8)
  const view = render(
    <ThemeProvider theme={theme}>
      <TagContext.Provider
        value={{ src: 'Aria', dst: 'Nicole', preset: 'preset0' }}
      >
        <TeamBuffs teammateKey="Aria" />
      </TagContext.Provider>
    </ThemeProvider>,
    { wrapper }
  )
  expect(view.getByText('Collaborative Stage active')).toBeTruthy()
  expect(view.getByText('3s')).toBeTruthy()
})

// 3.4, #310. Genesis Flare's 450% plus Yanagi's Core 0 bonus of 125%
// (char_Yanagi_gen.json:177). The 25% Fire DMG bonus is synthetic.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L596-L631
it('keeps Fire and additive Disorder bonuses on Sunbringer’s Optimize target', async () => {
  const key = 'Sunbringer'
  await loadTeamSheets([key, 'Yanagi'], [])
  const { database, wrapper } = setup(key)
  const { teams, chars } = database
  chars.getOrCreate('Yanagi')
  chars.set('Yanagi', { core: 0 })
  teams.setTeammate(key, 'Yanagi', 0)
  teams.setFrame0(key, {
    ref: { sheet: key, name: 'disorderDmgInst_fire', dim: 'anomalyDmg' },
  })
  const setElapsed = (seconds: number) =>
    teams.setFrameConditional(
      key,
      0,
      'anomaly',
      'anomTimePassed',
      key,
      null,
      seconds
    )
  setElapsed(10)
  const { result } = renderHook(() => useEquippedOptTargetValue(), { wrapper })
  const base = result.current!
  expect(base).toBeGreaterThan(0)
  act(() => {
    setElapsed(5)
  })
  expect(result.current).toBe(base)
  act(() => {
    teams.setFrameBonusStat(
      key,
      0,
      { qt: 'combat', q: 'dmg_', attribute: 'fire' },
      25,
      false
    )
  })
  expect(result.current).toBeCloseTo(base * 1.25, 8)
  act(() => {
    teams.setFrameConditional(
      key,
      0,
      'Yanagi',
      'exSpecial_used',
      'Yanagi',
      null,
      1
    )
  })
  expect(result.current).toBeCloseTo(base * 1.25 * (575 / 450), 8)
})

// ZZZ 3.4 char_Aria_gen.json:138. Delusion Reprise grants the whole squad
// 50 ATK for 30s and replaces the previous instance when reactivated.
// Sunna.json:7–34 and HakushinData c89ce79 character/1491.json:701,1569.
// Lv. 1 with no equipment or Core upgrades grants 30% of 108 ATK.
const squadBuffs = {
  Aria: {
    labels: ariaLabels,
    generated: aria,
    grant: 50,
    grantLabel: undefined,
    control: /Ether Veil: Delusion Reprise.*50.*ATK.*30s/,
  },
  Sunna: {
    labels: sunnaLabels,
    generated: sunna,
    grant: 32.4,
    grantLabel: 'Squad ATK from Sunna’s initial ATK',
    control: /Angelic Chord-ination.*40s/,
  },
}
it.each([
  ['Aria', 'Aria'],
  ['Aria', 'Anby'],
  ['Sunna', 'Sunna'],
  ['Sunna', 'Anby'],
] as const)(
  'keeps %s’s squad buff in sync with the saved Optimize ATK target for %s',
  { timeout: 20000 },
  async (source, key) => {
    const { labels, generated, grant, grantLabel, control } = squadBuffs[source]
    await loadTeamSheets([source, 'Anby'], [])
    i18n.addResourceBundle('en', `char_${source}`, labels)
    i18n.addResourceBundle('en', `char_${source}_gen`, generated)
    i18n.addResourceBundle('en', 'sheet', sheetLabels)
    const storage = new SandboxStorage()
    const mate = key === source ? 'Anby' : source
    const { database } = setup(key, storage)
    database.chars.getOrCreate(mate)
    database.chars.set(source, { level: 1, promotion: 0, core: 0 })
    database.teams.setTeammate(key, mate, 0)
    database.teams.setFrame0(key, {
      ref: { sheet: 'stat', name: 'atk', dim: 'final' },
    })

    function open() {
      const { view } = openSheet(storage, source, key, <CharStatsDisplay />)
      return {
        checkGrant() {
          if (grantLabel)
            expect(
              view.getByText(grantLabel).closest('li')?.textContent
            ).toContain(valueString(grant))
        },
        toggle: () =>
          fireEvent.click(view.getByRole('button', { name: control })),
        score() {
          const value = Number(view.getByRole('status').textContent)
          expect(value).toBeGreaterThan(0)
          expect(
            view.container.querySelector('[data-stat="atk"]')?.textContent
          ).toContain(valueString(value))
          return value
        },
        unmount: view.unmount,
      }
    }

    const before = open()
    const baseline = before.score()
    if (key === 'Sunna') expect(baseline).toBe(108)
    before.toggle()
    expect(before.score()).toBeCloseTo(baseline + grant)
    before.checkGrant()
    before.unmount()
    const saved = open()
    expect(saved.score()).toBeCloseTo(baseline + grant)
    saved.checkGrant()
    saved.toggle()
    expect(saved.score()).toBe(baseline)
    saved.toggle()
    expect(saved.score()).toBeCloseTo(baseline + grant)
  }
)

async function veilSquad() {
  await loadTeamSheets(['Anby', 'Sunna', 'Aria'], [])
  i18n.addResourceBundle('en', 'char_Sunna', sunnaLabels)
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  i18n.addResourceBundle('en', 'char_Aria_gen', aria)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Anby', storage)
  database.chars.getOrCreate('Aria')
  database.chars.getOrCreate('Sunna')
  database.teams.setTeammate('Anby', 'Sunna', 0)
  database.teams.setTeammate('Anby', 'Aria', 1)
  database.teams.setFrame0('Anby', {
    ref: { sheet: 'stat', name: 'atk', dim: 'final' },
  })
  return { database, storage }
}

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:706, 1501.json:1335.
it('shows only one Delusion Reprise grant on the squad and saved ATK target', {
  timeout: 20000,
}, async () => {
  const { storage } = await veilSquad()
  const open = () =>
    openSheet(storage, 'Sunna', 'Anby', <CharStatsDisplay />, 'Aria')
  let state = open()
  const baseline = state.score()!
  expect(baseline).toBeGreaterThan(0)
  const check = (grant: number) => {
    expect(state.score()).toBeCloseTo(baseline + grant)
    expect(
      state.view.container.querySelector('[data-stat="atk"]')?.textContent
    ).toContain(valueString(baseline + grant))
    expect(state.view.queryAllByText('50')).toHaveLength(grant ? 1 : 0)
  }
  const reload = () => {
    state.view.unmount()
    state = open()
  }
  const toggle = (name: RegExp) =>
    fireEvent.click(state.view.getByRole('button', { name }))
  const technique = /Delusion Reprise.*50.*ATK.*40s/
  const ultimate = /Delusion Reprise.*50.*ATK.*30s/
  check(0)
  toggle(technique)
  check(50)
  reload()
  check(50)
  toggle(ultimate)
  check(50)
  reload()
  check(50)
  toggle(ultimate)
  check(50)
  toggle(ultimate)
  toggle(technique)
  check(50)
  reload()
  check(50)
  toggle(ultimate)
  check(0)
})

// ZZZ 3.4, HakushinData c89ce79 character/1451.json:1825, 1051.json:1232 and
// 1341.json:1625.
it('grants one Wellspring to a saved team that has it on for three Agents', async () => {
  await loadTeamSheets(['Yidhari', 'Lucia', 'Zhao'], [])
  i18n.addResourceBundle('en', 'char_Yidhari', yidhariLabels)
  i18n.addResourceBundle('en', 'char_Yidhari_gen', yidhari)
  i18n.addResourceBundle('en', 'char_Lucia', luciaLabels)
  i18n.addResourceBundle('en', 'char_Lucia_gen', lucia)
  i18n.addResourceBundle('en', 'char_Zhao', zhaoLabels)
  i18n.addResourceBundle('en', 'char_Zhao_gen', zhao)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const saved = [
    ['Yidhari', 'etherVeil'],
    ['Lucia', 'etherVeil'],
    ['Zhao', 'etherVeilWellspring'],
  ] as const
  const { database } = setup('Yidhari', storage)
  for (const [key] of saved) database.chars.getOrCreate(key)
  storage.set('zzz_team_Yidhari', {
    teammates: saved.map(([characterKey]) => ({ characterKey })),
    frames: [
      {
        ref: { sheet: 'stat', name: 'hp', dim: 'final' },
        conditionals: saved.map(([sheet, condKey]) => ({
          sheet,
          condKey,
          src: sheet,
          dst: null,
          condValue: 1,
        })),
      },
    ],
  })
  const state = openSheet(
    storage,
    'Yidhari',
    'Yidhari',
    undefined,
    'Lucia',
    'Zhao'
  )
  const veils = state.view.getAllByRole('button', {
    name: 'Ether Veil: Wellspring is active',
  })
  expect(veils).toHaveLength(3)
  const grants = () => state.view.queryAllByText('5%').length
  const granted = state.score()!
  expect(granted).toBeGreaterThan(0)
  expect(grants()).toBe(1)
  // It stays at one until the last of them is off
  for (const veil of veils.slice(0, 2)) {
    fireEvent.click(veil)
    expect(state.score()).toBeCloseTo(granted)
    expect(grants()).toBe(1)
  }
  fireEvent.click(veils[2])
  expect(state.score()).toBeCloseTo(granted / 1.05)
  expect(grants()).toBe(0)
})

// HakushinData c89ce79, character/1451.json:1875: 2% of the initial Max HP.
it('keeps Lucia’s M6 ATK from another Ether Veil or a squad member’s Wellspring in a saved team', async () => {
  await loadTeamSheets(['Lucia', 'Yidhari'], [])
  i18n.addResourceBundle('en', 'char_Yidhari', yidhariLabels)
  i18n.addResourceBundle('en', 'char_Yidhari_gen', yidhari)
  i18n.addResourceBundle('en', 'char_Lucia', luciaLabels)
  i18n.addResourceBundle('en', 'char_Lucia_gen', lucia)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Lucia', storage)
  database.chars.set('Lucia', {
    level: 1,
    promotion: 0,
    core: 0,
    mindscape: 6,
  })
  database.chars.getOrCreate('Yidhari')
  database.teams.setTeammate('Lucia', 'Yidhari', 0)
  database.teams.setFrame0('Lucia', {
    ref: { sheet: 'stat', name: 'atk', dim: 'final' },
  })
  const open = () => openSheet(storage, 'Lucia', 'Lucia', undefined, 'Yidhari')
  let state = open()
  const reload = () => {
    state.view.unmount()
    state = open()
  }
  const other = () =>
    fireEvent.click(
      state.view.getByRole('button', {
        name: 'Lucia is inside an Ether Veil without its own setting',
      })
    )
  // Lucia's card has two of these, in her Core Passive and Mindscape 2
  const yidhariWellspring = () =>
    fireEvent.click(
      state.view
        .getAllByRole('button', { name: 'Ether Veil: Wellspring is active' })
        .at(-1)!
    )
  const check = (atk: number) => expect(state.score()).toBeCloseTo(atk, 6)
  // Level 1 ATK and HP, from stats/Data/Characters/Lucia.json:8-12
  const baseline = 109
  const inVeil = baseline + 681 * 0.02
  check(baseline)
  other()
  check(inVeil)
  reload()
  check(inVeil)
  yidhariWellspring()
  check(inVeil)
  other()
  check(inVeil)
  reload()
  check(inVeil)
  act(() => state.database.teams.setTeammate('Lucia', null, 0))
  check(baseline)
})

// HakushinData c89ce79, character/1341.json:1542: 10% squad DMG at up to 15,000
// initial Max HP, once in any Ether Veil.
it('keeps Zhao’s squad DMG from her saved setting or a squad member’s Wellspring', async () => {
  await loadTeamSheets(['Anby', 'Zhao', 'Lucia'], [])
  i18n.addResourceBundle('en', 'char_Zhao', zhaoLabels)
  i18n.addResourceBundle('en', 'char_Zhao_gen', zhao)
  i18n.addResourceBundle('en', 'char_Lucia', luciaLabels)
  i18n.addResourceBundle('en', 'char_Lucia_gen', lucia)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Anby', storage)
  for (const key of ['Zhao', 'Lucia'] as const) {
    database.chars.getOrCreate(key)
    database.chars.set(key, { level: 1, promotion: 0, core: 0 })
  }
  // A team saved before Wellspring turned the bonus on, with only `inEtherVeil`
  storage.set('zzz_team_Anby', {
    teammates: ['Anby', 'Zhao', 'Lucia'].map((characterKey) => ({
      characterKey,
    })),
    frames: [
      {
        ref: {
          sheet: 'Anby',
          name: 'BasicAttackTurboVolt_0',
          dim: 'standardDmg',
        },
        conditionals: [
          {
            sheet: 'Zhao',
            condKey: 'inEtherVeil',
            src: 'Zhao',
            dst: null,
            condValue: 1,
          },
        ],
      },
    ],
  })
  const open = () => openSheet(storage, 'Zhao', 'Anby', undefined, 'Lucia')
  let state = open()
  const reload = () => {
    state.view.unmount()
    state = open()
  }
  const manual = () =>
    fireEvent.click(
      state.view.getByRole('button', {
        name: 'Zhao is inside an Ether Veil without its own setting',
      })
    )
  // The other one is Zhao's own, on the card before Lucia's
  const luciaWellspring = () =>
    fireEvent.click(
      state.view
        .getAllByRole('button', { name: 'Ether Veil: Wellspring is active' })
        .at(-1)!
    )
  const granted = state.score()!
  expect(granted).toBeGreaterThan(0)
  const check = (on: boolean) => {
    expect(state.score()).toBeCloseTo(on ? granted : granted / 1.1, 6)
    expect(state.view.queryAllByText('10%')).toHaveLength(on ? 1 : 0)
    expect(
      state.view.queryAllByText(
        'Squad DMG Bonus while Zhao is inside any Ether Veil'
      )
    ).toHaveLength(on ? 1 : 0)
  }
  check(true)
  manual()
  check(false)
  luciaWellspring()
  check(true)
  reload()
  check(true)
  manual()
  check(true)
  luciaWellspring()
  check(true)
  reload()
  check(true)
})

/** The set's card on Billy, whose settings it saves */
function WhiteWaterBalladCard() {
  const { database } = useDatabaseContext()
  const { conditionals } = useTeam('Billy')!.frames[0]
  return (
    <SrcDstDisplayContext.Provider
      value={{
        srcDisplay: { Billy: 'Billy' },
        dstDisplay: {},
        showSrcPicker: false,
      }}
    >
      <SetConditionalContext.Provider
        value={(sheet, name, _src, _dst, value) => {
          if (sheet === 'WhiteWaterBallad')
            database.teams.setFrameConditional(
              'Billy',
              0,
              sheet,
              name,
              'Billy',
              null,
              value
            )
        }}
      >
        <ConditionalValuesContext.Provider value={conditionals}>
          <div data-testid="set">
            <DiscSheetDisplay setKey="WhiteWaterBallad" />
          </div>
        </ConditionalValuesContext.Provider>
      </SetConditionalContext.Provider>
    </SrcDstDisplayContext.Provider>
  )
}

// 3.4, HakushinData c89ce79, equipment/33500.json:5, over the 5% every Agent has.
it('keeps White Water Ballad’s CRIT Rate from its saved setting or a squad member’s Wellspring', async () => {
  await loadTeamSheets(['Billy', 'Lucia'], [])
  i18n.addResourceBundle('en', 'char_Lucia', luciaLabels)
  i18n.addResourceBundle('en', 'char_Lucia_gen', lucia)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Billy', storage)
  database.chars.set('Billy', { level: 1, promotion: 0, core: 0 })
  database.chars.getOrCreate('Lucia')
  for (const slotKey of ['1', '2', '3', '4'] as const)
    database.discs.new({
      slotKey,
      setKey: 'WhiteWaterBallad',
      rarity: 'S',
      level: 0,
      mainStatKey: ({ 1: 'hp', 2: 'atk', 3: 'def', 4: 'atk_' } as const)[
        slotKey
      ],
      substats: [],
      location: 'Billy',
      lock: false,
      trash: false,
    })
  // A team saved before Wellspring turned the bonus on, with only `inEtherVeil`
  storage.set('zzz_team_Billy', {
    teammates: ['Billy', 'Lucia'].map((characterKey) => ({ characterKey })),
    frames: [
      {
        ref: { sheet: 'stat', name: 'crit_', dim: 'final' },
        conditionals: [
          {
            sheet: 'WhiteWaterBallad',
            condKey: 'inEtherVeil',
            src: 'Billy',
            dst: null,
            condValue: 1,
          },
        ],
      },
    ],
  })
  const open = async () => {
    const state = openSheet(storage, 'Lucia', 'Billy', <WhiteWaterBalladCard />)
    // The name of the set loads first
    await state.view.findByRole('status')
    return state
  }
  let state = await open()
  const reload = async () => {
    state.view.unmount()
    state = await open()
  }
  const manual = () =>
    fireEvent.click(
      state.view.getByRole('button', {
        name: 'Equipper is inside an Ether Veil without its own setting, or left any Ether Veil less than 15s ago',
      })
    )
  // Lucia's card has two of these, in her Core Passive and Mindscape 2
  const luciaWellspring = () =>
    fireEvent.click(
      state.view.getAllByRole('button', {
        name: 'Ether Veil: Wellspring is active',
      })[0]
    )
  const check = (on: boolean) => {
    expect(state.score()).toBeCloseTo(on ? 0.15 : 0.05, 8)
    const rows = state.view.getByTestId('set').querySelectorAll('li')
    expect([...rows].map((row) => row.textContent)).toEqual(
      on ? [expect.stringMatching(/CRIT Rate.*10%/)] : []
    )
  }
  check(true)
  manual()
  check(false)
  luciaWellspring()
  check(true)
  await reload()
  check(true)
  manual()
  check(true)
  luciaWellspring()
  check(true)
  manual()
  luciaWellspring()
  check(true)
  act(() => state.database.teams.setTeammate('Billy', null, 0))
  check(false)
})

// HakushinData c89ce79 character/1491.json:1679. Anby.json:8, level 1 ATK.
it('shows Sunna’s M2 ATK from another Veil or Aria and ignores locked saved settings', async () => {
  const { storage, database } = await veilSquad()
  database.chars.set('Anby', { level: 1, promotion: 0, core: 0 })
  database.chars.set('Sunna', { mindscape: 2 })
  const open = () => openSheet(storage, 'Sunna', 'Anby')
  const other = {
    name: /Sunna is inside an Ether Veil without its own setting/,
  }
  const active = open()
  expect(active.score()).toBe(95)
  fireEvent.click(active.view.getByRole('button', other))
  expect(active.score()).toBeCloseTo(104.5)
  expect(active.view.getByText('10%')).toBeTruthy()
  active.view.unmount()
  const saved = open()
  expect(saved.score()).toBeCloseTo(104.5)
  saved.view.unmount()
  saved.database.chars.set('Sunna', { mindscape: 1 })
  const locked = open()
  expect(locked.view.queryByRole('button', other)).toBeNull()
  expect(locked.score()).toBe(95)
  locked.view.unmount()
  locked.database.chars.set('Sunna', { mindscape: 2 })
  const shared = openSheet(storage, 'Sunna', 'Anby', null, 'Aria')
  fireEvent.click(shared.view.getByRole('button', other))
  expect(shared.score()).toBe(95)
  fireEvent.click(
    shared.view.getByRole('button', { name: /Delusion Reprise.*30s/ })
  )
  expect(shared.score()).toBeCloseTo(154.5)
  expect(shared.view.getByText('10%')).toBeTruthy()
})

it('explains which Cat’s Gaze bonuses and trigger mechanics remain unmodelled', () => {
  const note = incompleteCharSheets.Sunna?.note
  expect(note).toMatch(/Focused Creation!/)
  expect(note).toMatch(/skill-specific bonuses/i)
  expect(note).toMatch(/unverified/)
  expect(note).toMatch(/Claw Sharpener/)
  expect(note).not.toMatch(/Mindscape 6 is not modelled|only base stats/i)
})

// ZZZ 3.4, Anby.json:7–41 and HakushinData c89ce79 character/1491.json:1654,1673,1691.
// Lv. 1 Turbo Volt starts at 95 × 31.2%, with 50 Level Factor vs 50 DEF.
it('keeps Sunna’s combat states and Anby’s displayed and saved hit in sync', async () => {
  await loadTeamSheets(['Anby', 'Sunna', 'Ellen'], [])
  i18n.addResourceBundle('en', 'char_Anby_gen', anby)
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'char_Sunna', sunnaLabels)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Anby', storage)
  const { chars, teams } = database
  chars.set('Anby', { level: 1, promotion: 0, core: 0, basic: 1, mindscape: 0 })
  chars.getOrCreate('Sunna')
  chars.getOrCreate('Ellen')
  teams.setTeammate('Anby', 'Sunna', 0)
  teams.setTeammate('Anby', 'Ellen', 1)
  teams.set('Anby', { enemyDef: 50, enemyStunMultiplier: 150 })
  teams.setFrame0('Anby', {
    ref: { sheet: 'Anby', name: 'BasicAttackTurboVolt_0', dim: 'standardDmg' },
    critMode: 'nonCrit',
  })
  teams.setFrameConditional('Anby', 0, 'enemy', 'isStunned', 'Anby', null, 1)

  const counterpoint = /Daydreamer’s Counterpoint.*40s/
  const stacks = /Cat’s Gaze stacks.*40s/
  const ultimate = /after Sunna’s Ultimate.*60s/
  const open = () => openSheet(storage, 'Sunna', 'Anby', <CharStatsDisplay />)
  let state = open()
  expect(state.view.queryByText(stacks)).toBeNull()
  expect(state.view.queryByRole('button', { name: ultimate })).toBeNull()
  act(() => state.database.chars.set('Sunna', { mindscape: 1 }))
  expect(state.view.getByText(stacks)).toBeTruthy()
  expect(state.view.queryByRole('button', { name: ultimate })).toBeNull()
  act(() => state.database.chars.set('Sunna', { mindscape: 4 }))

  const toggle = (name: RegExp) =>
    fireEvent.click(state.view.getByRole('button', { name }))
  const setStacks = (value: number) =>
    fireEvent.change(state.view.getByRole('slider'), { target: { value } })
  function check(damage: number) {
    expect(state.score()).toBeCloseTo(damage, 6)
    const rows = state.view
      .getAllByText('1st-Hit')
      .map((el) => el.closest('li')?.textContent)
    expect(rows).toContainEqual(expect.stringContaining(valueString(damage)))
  }
  function reload(damage: number) {
    check(damage)
    state.view.unmount()
    state = open()
    check(damage)
  }
  check(22.23)
  toggle(counterpoint)
  reload(26.676)
  act(() => state.database.teams.setTeammate('Anby', null, 1))
  check(22.23)
  act(() => state.database.teams.setTeammate('Anby', 'Ellen', 1))
  check(26.676)
  toggle(counterpoint)
  setStacks(3)
  reload(24.83798883)
  setStacks(0)
  toggle(ultimate)
  reload(26.2314)
  toggle(counterpoint)
  setStacks(3)
  reload(35.17059218)
  for (const [label, value] of [
    ['Stun DMG Multiplier increase', /30(\.0)?%/],
    ['Enemy DEF reduction', /21(\.0)?%/],
    ['Squad DMG Bonus', /18(\.0)?%/],
  ] as const)
    expect(state.view.getByText(label).closest('li')?.textContent).toMatch(
      value
    )
  toggle(counterpoint)
  setStacks(0)
  toggle(ultimate)
  reload(22.23)
}, 30000)

// ZZZ 3.4, HakushinData c89ce79 character/1491.json:292–293,1685,1697.
// The first hit starts at 43.4% and gains 4 percentage points per level.
it('keeps Sunna’s saved Mischief Meteor Hammer hit through M3 and M5', async () => {
  const key = 'Sunna'
  await loadTeamSheets([key], [])
  const storage = new SandboxStorage()
  const { database } = setup(key, storage)
  database.teams.set(key, { enemyDef: 0 })
  database.teams.setFrame0(key, {
    ref: {
      sheet: key,
      name: 'BasicAttackMischiefMeteorHammer_0',
      dim: 'standardDmg',
    },
    critMode: 'nonCrit',
  })
  for (const [mindscape, percent] of [
    [2, 43.4],
    [3, 51.4],
    [4, 51.4],
    [5, 59.4],
  ] as const) {
    database.chars.set(key, {
      level: 1,
      promotion: 0,
      core: 0,
      basic: 1,
      mindscape,
    })
    const { wrapper } = setup(key, storage)
    const { result, unmount } = renderHook(useEquippedOptTargetValue, {
      wrapper,
    })
    expect(result.current).toBeCloseTo((108 * percent) / 100, 6)
    unmount()
  }
})

it('shares a stable resolved target across controls and unrelated team edits', async () => {
  await loadTeamSheets(['Anby'], [])
  const { database, wrapper } = setup()
  database.teams.setFrame0('Anby', {
    ref: { sheet: 'stat', name: 'pen', dim: 'final' },
  })
  const { result } = renderHook(
    () => [useResolvedOptTarget(), useResolvedOptTarget()],
    { wrapper }
  )
  const [target, other] = result.current
  expect(target.tag?.q).toBe('pen')
  expect(other).toBe(target)
  act(() => {
    database.teams.setTeammateOptConfigId(
      'Anby',
      'Anby',
      database.optConfigs.new({})
    )
  })
  expect(result.current[0]).toBe(target)
  act(() => {
    database.teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'atk', dim: 'final' },
    })
  })
  expect(result.current[1].tag?.q).toBe('atk')
})

function useCatsGazeTarget(key: CharacterKey) {
  return {
    ...useResolvedOptTarget(),
    score: useEquippedOptTargetValue(),
    options: useCharCatalogRows(key, useZzzCalcContext())
      .rows.map((row) => refFromJoinedRow(row))
      .filter((ref) => ref?.name === 'catsGaze'),
  }
}

// 3.4 Sunna.json:7–34 and HakushinData c89ce79 character/1491.json:1569,1679,1703.
// Lv1 Core 0, 108 initial ATK gives 3.24% extra CRIT DMG.
it('suspends and restores Sunna’s saved Cat’s Gaze with Focused Creation!', async () => {
  const key = 'Sunna'
  await loadTeamSheets([key, 'Piper'], [])
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'char_Sunna', sunnaLabels)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup(key, storage)
  database.chars.set(key, { level: 1, promotion: 0, core: 0, mindscape: 6 })
  database.chars.getOrCreate('Piper')
  database.teams.setTeammate(key, 'Piper', 0)
  database.teams.set(key, { enemyDef: 0 })
  database.teams.setFrame0(key, { critMode: 'nonCrit' })
  const ref = { sheet: key, name: 'catsGaze', dim: 'standardDmg' } as const
  const control = { name: /Focused Creation!.*8s.*EX Special/ }
  const expected = 108 * 3.5 * 1.5324 * 1.5
  function open() {
    const sheet = openSheet(storage, key, key, <CharStatsDisplay />)
    const hook = renderHook(() => useCatsGazeTarget(key), {
      wrapper: sheet.wrapper,
    })
    return {
      ...sheet,
      target: hook.result,
      close() {
        sheet.view.unmount()
        hook.unmount()
      },
    }
  }
  let state = open()
  function reload(mindscape?: number) {
    state.close()
    if (mindscape !== undefined) state.database.chars.set(key, { mindscape })
    state = open()
  }
  const toggle = () => fireEvent.click(state.view.getByRole('button', control))
  function check(active: boolean) {
    const { current } = state.target
    expect(current.ref).toEqual(ref)
    expect(current.options).toEqual(active ? [ref] : [])
    const row = state.view.queryByText('Cat’s Gaze')
    if (active) {
      expect(current.score).toBeCloseTo(expected)
      expect(row?.closest('li')?.textContent).toContain(valueString(expected))
    } else {
      expect(current.tag).toBeUndefined()
      expect(current.score).toBeUndefined()
      expect(row).toBeNull()
    }
  }
  expect(state.target.current.options).toEqual([])
  toggle()
  const choice = state.target.current.options[0]!
  expect(choice).toEqual(ref)
  const picker = render(<OptTargetSelectedLabel formulaRef={choice} />, {
    wrapper: state.wrapper,
  })
  expect(picker.container.textContent).toContain('Cat’s Gaze')
  picker.unmount()
  act(() => state.database.teams.setFrame0(key, { ref: choice }))
  check(true)
  expect(
    state.view.getByText('Sunna’s CRIT DMG from initial ATK').closest('li')
      ?.textContent
  ).toMatch(/3\.2\d?%/)
  reload()
  check(true)
  toggle()
  check(false)
  reload()
  check(false)
  toggle()
  check(true)
  reload(5)
  expect(state.view.queryByRole('button', control)).toBeNull()
  check(false)
  reload(6)
  check(true)
}, 30000)

// 3.4 stats/Data/Characters/{Soldier11,Piper,Remielle,Sunna}.json:1–34 and HakushinData
// c89ce79 character/1491.json:1569,1679,1703. Lv1 Core 0, no gear, zero enemy DEF.
it.each([
  ['Soldier11', 'Piper', 128, 3.5, 'fire'],
  ['Piper', 'Soldier11', 109, 5.4, 'physical'],
  ['Remielle', 'Soldier11', 124, 5.4, 'fire'],
] as const)(
  'keeps %s’s Cat’s Gaze selection through reload and squad changes',
  async (key, other, atk, multiplier, attribute) => {
    await loadTeamSheets([key, 'Sunna', other], [])
    i18n.addResourceBundle('en', 'char_Sunna', sunnaLabels)
    if (key === 'Remielle') {
      i18n.addResourceBundle('en', 'char_Remielle_gen', remielle)
      i18n.addResourceBundle('en', 'char_Remielle', english)
    }
    const storage = new SandboxStorage()
    const { database } = setup(key, storage)
    const levelOne = { level: 1, promotion: 0, core: 0 } as const
    database.chars.set(key, levelOne)
    database.chars.getOrCreate('Sunna')
    database.chars.set('Sunna', { ...levelOne, mindscape: 2 })
    database.chars.getOrCreate(other)
    database.chars.set(other, levelOne)
    database.teams.set(key, { enemyDef: 0 })
    database.teams.setTeammate(key, 'Sunna', 0)
    database.teams.setTeammate(key, other, 1)
    database.teams.setFrameConditional(
      key,
      0,
      'Sunna',
      'angelicChordination',
      'Sunna',
      null,
      1
    )

    function open() {
      const { wrapper, database } = setup(key, storage)
      const { result, unmount } = renderHook(() => useCatsGazeTarget(key), {
        wrapper,
      })
      return { result, unmount, teams: database.teams, wrapper }
    }
    const first = open()
    const ref = { sheet: key, name: 'catsGaze', dim: 'standardDmg' } as const
    expect(first.result.current.options).toEqual([ref])
    const choice = first.result.current.options[0]!
    const picker = render(<OptTargetSelectedLabel formulaRef={choice} />, {
      wrapper: first.wrapper,
    })
    expect(picker.container.textContent).toContain('Cat’s Gaze')
    if (key === 'Remielle')
      expect(picker.container.textContent).toContain('Physical')
    act(() => first.teams.setFrame0(key, { ref: choice }))
    const attack = key === 'Soldier11'
    const crit = attack ? 1.025 : 2.3
    const expected = (atk + 32.4) * multiplier * crit
    expect(first.result.current.score).toBeCloseTo(expected)
    picker.unmount()
    first.unmount()

    database.chars.set('Sunna', { mindscape: 6 })
    const teammate = openSheet(storage, 'Sunna', key)
    const toggleFocus = () =>
      fireEvent.click(
        teammate.view.getByRole('button', { name: /Focused Creation!/ })
      )
    toggleFocus()
    expect(teammate.score()).toBeCloseTo(expected * 1.5)
    expect(
      teammate.view
        .getByText('Squad DMG Bonus for Cat’s Gaze only')
        .closest('li')?.textContent
    ).toMatch(/50(\.0)?%/)
    expect(
      teammate.view.queryByText('Sunna’s CRIT DMG from initial ATK')
    ).toBeNull()
    toggleFocus()
    expect(teammate.score()).toBeCloseTo(expected)
    teammate.view.unmount()

    const { result, teams, wrapper } = open()
    const sheet = render(
      <ThemeProvider theme={theme}>
        <CharStatsDisplay />
      </ThemeProvider>,
      { wrapper }
    )
    await sheet.findByText(/Cat’s Gaze/, {}, { timeout: 10000 })
    function check(score: number) {
      expect(result.current.ref).toEqual(ref)
      expect(result.current.score).toBeCloseTo(score)
      expect(
        sheet.getByText(/Cat’s Gaze/).closest('li')?.textContent
      ).toContain(valueString(score))
    }
    check(expected)
    await act(async () =>
      teams.set(key, {
        teammates: ([key, other, 'Sunna'] as const).map((characterKey) => ({
          characterKey,
        })),
      })
    )
    check(expected)
    if (key === 'Remielle')
      expect(
        sheet.getByText(/Cat’s Gaze/).closest('li')?.textContent
      ).toContain('Fire')
    await act(async () => {
      teams.setTeammate(key, null, 1)
    })
    expect(result.current.options).toEqual([])
    expect(result.current.ref).toEqual(ref)
    expect(result.current.tag).toBeUndefined()
    expect(result.current.score).toBeUndefined()
    expect(sheet.queryByText(/Cat’s Gaze/)).toBeNull()
    await act(async () => {
      teams.setTeammate(key, 'Sunna', 1)
    })
    check(expected)
    // Change one combat stat at a time with the same 32.4 ATK grant.
    act(() =>
      teams.setFrameBonusStat(key, 0, { qt: 'combat', q: 'atk' }, 40, false)
    )
    const base = (atk + 32.4 + 40) * multiplier
    check(base * crit)
    act(() =>
      teams.setFrameBonusStat(
        key,
        0,
        { qt: 'combat', q: 'dmg_', attribute },
        25,
        false
      )
    )
    check(base * 1.25 * crit)
    act(() =>
      teams.setFrameBonusStat(key, 0, { qt: 'combat', q: 'crit_' }, 20, false)
    )
    check(base * 1.25 * (attack ? 1.125 : 2.3))
    act(() =>
      teams.setFrameBonusStat(
        key,
        0,
        { qt: 'combat', q: 'crit_dmg_' },
        50,
        false
      )
    )
    check(base * 1.25 * (attack ? 1.25 : 2.8))
    act(() => teams.setFrame0(key, { critMode: 'nonCrit' }))
    check(base * 1.25 * (attack ? 1 : 2.8))
    act(() => teams.setFrame0(key, { critMode: 'crit' }))
    check(base * 1.25 * (attack ? 2 : 2.8))
  },
  20000
)

// 3.4 stats/Data/Characters/{Jane,Anby}.json; test bonuses and RES are synthetic.
it.each([
  ['BasicAttackLeap_0', '1st-Hit'],
  ['SpecialAttackSliverOfLight_0', 'Sliver of Light'],
  ['standardDmgInst', 'Damage'],
] as const)(
  'shows matching %s scores after reordering and reloading Remielle',
  async (name, label) => {
    const key = 'Remielle'
    await loadTeamSheets([key, 'Jane', 'Anby'], [])
    i18n.addResourceBundle('en', 'char_Remielle_gen', remielle)
    const storage = new SandboxStorage()
    const { database, wrapper } = setup(key, storage)
    const { teams, chars } = database
    chars.getOrCreate('Jane')
    chars.getOrCreate('Anby')
    teams.setTeammate(key, 'Jane', 0)
    teams.setTeammate(key, 'Anby', 1)
    teams.setFrame0(key, {
      ref: { sheet: key, name, dim: 'standardDmg' },
      bonusStats: [
        {
          tag: { qt: 'combat', q: 'dmg_', attribute: 'physical' },
          value: 25,
          disabled: false,
        },
        {
          tag: { qt: 'combat', q: 'dmg_', attribute: 'electric' },
          value: 50,
          disabled: false,
        },
      ],
      enemyStats: [
        { tag: { q: 'res_', attribute: 'physical' }, value: 40 },
        { tag: { q: 'res_', attribute: 'electric' }, value: 20 },
      ],
    })

    function Comparison() {
      const { ref } = useResolvedOptTarget()
      const value = useEquippedOptTargetValue()
      return (
        <ThemeProvider theme={theme}>
          <header>
            {ref && <OptTargetSelectedLabel formulaRef={ref} inline />}
          </header>
          <output>{value}</output>
          <CharStatsDisplay />
        </ThemeProvider>
      )
    }
    let view = render(<Comparison />, { wrapper })
    function score(attribute: string) {
      const selected = view.container.querySelector('header')!.textContent
      expect(selected).toContain(attribute)
      const value = Number(view.container.querySelector('output')!.textContent)
      expect(value).toBeGreaterThan(0)
      const row = Array.from(view.container.querySelectorAll('li')).find(
        ({ textContent }) =>
          textContent?.includes(label) && textContent.includes(attribute)
      )
      expect(row?.textContent, label).toContain(value.toFixed(2))
      return value
    }
    await view.findByRole('banner', {}, { timeout: 10000 })
    const initial = score('Physical')
    await act(async () => {
      teams.set(key, {
        teammates: ([key, 'Anby', 'Jane'] as const).map((characterKey) => ({
          characterKey,
        })),
      })
    })
    const reordered = score('Electric')
    expect(reordered / initial).toBeCloseTo(1.6)
    view.unmount()
    const reopened = setup(key, storage)
    view = render(<Comparison />, { wrapper: reopened.wrapper })
    await view.findByRole('banner', {}, { timeout: 10000 })
    expect(score('Electric')).toEqual(reordered)
  },
  20000
)

// https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7891927539
it('scores the saved direct target of a solo Remielle', async () => {
  const key = 'Remielle'
  await loadTeamSheets([key], [])
  const { database, wrapper } = setup(key)
  const ref = {
    sheet: key,
    name: 'standardDmgInst',
    dim: 'standardDmg',
  } as const
  database.teams.setFrame0(key, { ref })
  const { result } = renderHook(
    () => ({
      ...useResolvedOptTarget(),
      value: useEquippedOptTargetValue(),
    }),
    { wrapper }
  )
  expect(result.current.ref).toEqual(ref)
  expect(result.current.tag).toBeDefined()
  expect(result.current.value).toBeGreaterThan(0)
  const { container } = render(<OptTargetSelectedLabel formulaRef={ref} />, {
    wrapper,
  })
  expect(container.textContent).toBe('Lumiflux Damage')
})

// #266. Optimize shows the ordinary Luminize estimate and source status for
// every target whose store holds ordinary Voidflares. 3.4 char_Remielle_gen.json
// :270,285: Phase Flow clears Special Voidflares only.
it.each([
  ['assist_luminize_dmg', 'ordinary'],
  ['assist_fullStoreLuminize_dmg', 'full-store'],
] as const)(
  'explains %s (%s) on Optimize while its store holds ordinary Voidflares',
  async (name, _kind) => {
    const key = 'Remielle'
    await loadTeamSheets([key, 'Anby'], [])
    const storage = new SandboxStorage()
    const { database } = setup(key, storage)
    const { teams, chars } = database
    chars.set(key, { promotion: 5, mindscape: 1 })
    chars.getOrCreate('Anby')
    teams.setFrame0(key, { ref: { sheet: key, name, dim: 'derivedDmg' } })
    const store = (condKey: string, value: number) =>
      teams.setFrameConditional(key, 0, key, condKey, key, null, value)
    function notice() {
      const { wrapper } = setup(key, storage)
      const { result, unmount } = renderHook(
        () => ({
          tag: useResolvedOptTarget().tag,
          ...useLuminizeTargetNotices(),
        }),
        { wrapper }
      )
      const { tag, showEstimate, showSourceStatus } = result.current
      unmount()
      return {
        available: !!tag,
        estimate: showEstimate,
        status: showSourceStatus,
      }
    }
    // Solo, no ordinary source: both counts unset mean 3 ordinary Voidflares
    expect(notice()).toEqual({
      available: false,
      estimate: false,
      status: true,
    })
    teams.setTeammate(key, 'Anby', 0)
    expect(notice()).toEqual({ available: true, estimate: true, status: false })
    // No ordinary Voidflares stored: nothing to estimate
    store('storedVoidflares', 4)
    expect(notice()).toEqual({
      available: true,
      estimate: false,
      status: false,
    })
    if (name !== 'assist_fullStoreLuminize_dmg') return
    // The Special Voidflares are unavailable, not the ordinary source
    store('phaseFlow', 1)
    expect(notice()).toEqual({
      available: false,
      estimate: false,
      status: false,
    })
    store('storedVoidflares', 3)
    expect(notice()).toEqual({
      available: false,
      estimate: false,
      status: false,
    })
    teams.setTeammate(key, null, 0)
    expect(notice()).toEqual({
      available: false,
      estimate: false,
      status: true,
    })
  },
  20_000
)

// #264, #266: one shared store is modelled. The evidence issues track the rest.
it('warns about Remielle’s remaining limitations and links their evidence issues', () => {
  const warning = incompleteCharSheets.Remielle!
  expect(warning.issues).toEqual([260, 261, 262])
  const note = String(warning.note)
  expect(note).not.toMatch(/separately|solo/i)
  for (const caveat of [
    /teammate of Remielle’s level/i,
    /ordinary damage still needs verification/i,
  ])
    expect(note).toMatch(caveat)
})

// 3.4 stats/Data/Characters/{Billy,Ben}.json and Wengine/{CannonRotor,BigCylinder}.json.
it.each([
  ['Billy', 'CannonRotor', 'BigCylinder'],
  ['Ben', 'BigCylinder', 'CannonRotor'],
] as const)(
  'for %s, resolves a saved W-Engine hit only with the matching live equipment',
  async (key, engine, other) => {
    await loadTeamSheets([key], [engine, other])
    const storage = new SandboxStorage()
    const { database, character } = setup(key, storage)
    const wengineId = database.wengines.new(initialWengine(engine))
    const listId = database.generatedBuildList.new({
      buildDate: 1,
      builds: [{ value: 0, wengineId, discIds: character.equippedDiscs }],
    })
    const ref = {
      sheet: engine,
      name: 'damage',
      dim: 'standardDmg',
    } as const
    database.teams.setFrame0(key, { ref })
    const { wrapper, database: reopened } = setup(key, storage, listId)
    const { result } = renderHook(
      () => ({
        ...useResolvedOptTarget(),
        value: useEquippedOptTargetValue(),
      }),
      { wrapper }
    )
    expect(result.current.ref).toEqual(ref)
    expect(result.current.value).toBeGreaterThan(0)
    expect(result.current.dims).toContain(ref.dim)
    act(() => reopened.teams.setFrame0(key, { ref: { ...ref, sheet: other } }))
    expect(result.current.tag).toBeUndefined()
    expect(result.current.value).toBeUndefined()
  }
)

it('reopens the selected Special Voidflare cast without reviving a canceled refill', async () => {
  const key = 'Remielle'
  await loadTeamSheets([key, 'Yanagi', 'Jane'], [])
  const storage = new SandboxStorage()
  const { database } = setup(key, storage)
  database.chars.set(key, { promotion: 5, mindscape: 6 })
  database.chars.getOrCreate('Yanagi')
  database.chars.getOrCreate('Jane')
  database.teams.setTeammate(key, 'Yanagi', 0)
  database.teams.setTeammate(key, 'Jane', 1)
  const ref = {
    sheet: key,
    name: 'basic_rainbowsEnd_specialLuminize_dmg',
    dim: 'derivedDmg',
  } as const
  database.teams.setFrame0(key, { ref })
  function reopen() {
    const { wrapper } = setup(key, storage)
    const { result, unmount } = renderHook(
      () => ({
        ref: useResolvedOptTarget().ref,
        value: useEquippedOptTargetValue(),
      }),
      { wrapper }
    )
    expect(result.current.ref).toEqual(ref)
    const { value } = result.current
    unmount()
    return value
  }
  const set = (name: string, value: number) =>
    database.teams.setFrameConditional(key, 0, key, name, key, null, value)
  const entry = reopen()!
  expect(entry).toBeGreaterThan(0)
  // 3.4 char_Remielle_gen.json:270,285,347. Radiant Turn alone follows
  // Phase Flow, so the entry store has already been cleared.
  set('phaseFlow', 2)
  expect(reopen()).toBeUndefined()
  set('m6SpecialVoidflares', 1)
  expect(reopen()).toBeCloseTo(entry / 4)
  set('phaseFlow', 0)
  expect(reopen()).toBeCloseTo(entry / 4)
  set('m6SpecialVoidflares', 3)
  expect(reopen()).toBeUndefined()
  set('m6SpecialVoidflares', 2)
  expect(reopen()).toEqual(entry)
  set('phaseFlow', 1)
  expect(reopen()).toBeUndefined()
  set('phaseFlow', 0)
  expect(reopen()).toBeUndefined()
  set('m6SpecialVoidflares', 99)
  expect(reopen()).toBeUndefined()
})

it('does not turn unsupported saved choices into Lumiflux Tint or Ultimate Abloom', async () => {
  await loadTeamSheets(['Velina', 'Piper'], [])
  const storage = new SandboxStorage()
  storage.set('zzz_team_Velina', {
    teammates: [{ characterKey: 'Velina' }, { characterKey: 'Piper' }],
    frames: [
      {
        ref: { sheet: 'Velina', name: 'SweepingCyclone_1', dim: 'standardDmg' },
        conditionals: [
          { sheet: 'Velina', condKey: 'chromaticTint', condValue: 7 },
          { sheet: 'Velina', condKey: 'windAbloom', condValue: 4 },
          { sheet: 'anomaly', condKey: 'windswept', condValue: 1 },
        ].map((c) => ({ ...c, src: 'Velina', dst: null })),
      },
    ],
  })
  const { wrapper, database: reopened } = setup('Velina', storage)
  reopened.chars.getOrCreate('Piper')
  const { result } = renderHook(useEquippedOptTargetValue, { wrapper })
  expect(result.current).toBeUndefined()
  act(() =>
    reopened.teams.setFrame0('Velina', {
      ref: { sheet: 'Velina', name: 'windAbloomDmg', dim: 'derivedDmg' },
    })
  )
  expect(result.current).toBeUndefined()
  act(() =>
    reopened.teams.setFrameConditional(
      'Velina',
      0,
      'Velina',
      'windAbloom',
      'Velina',
      null,
      3
    )
  )
  expect(result.current).toBeGreaterThan(0)
})

// #141 Testing Decisions, CNPRODWin3.4.0. Joyau Dore at Lv. 1 gives 1.488 initial Energy Regen.
it('reopens Velina’s generated build and suspends the Ultimate target until eligible again', async () => {
  const key = 'Velina'
  await loadTeamSheets([key, 'Piper', 'Anby'], ['JoyauDore'])
  const storage = new SandboxStorage()
  const { database, character } = setup(key, storage)
  database.chars.set(key, { promotion: 5, mindscape: 5 })
  database.chars.getOrCreate('Piper')
  database.chars.getOrCreate('Anby')
  const wengineId = database.wengines.new({
    ...initialWengine('JoyauDore'),
    level: 1,
    modification: 0,
  })
  const listId = database.generatedBuildList.new({
    buildDate: 1,
    builds: [{ value: 0, wengineId, discIds: character.equippedDiscs }],
  })
  const basic = {
    sheet: key,
    name: 'BasicAttackDancingFans_0',
    dim: 'standardDmg',
  } as const
  database.teams.setFrame0(key, { ref: basic })
  const {
    wrapper,
    database: { teams },
  } = setup(key, storage, listId)
  const { result } = renderHook(
    () => ({
      ...useResolvedOptTarget(),
      value: useEquippedOptTargetValue(),
      calc: useZzzCalcContext()!,
    }),
    { wrapper }
  )
  expect(result.current.ref).toEqual(basic)
  expect(result.current.value).toBeGreaterThan(0)
  expect(result.current.calc.compute(own.initial.enerRegen).val).toBeCloseTo(
    1.488,
    8
  )
  expect(result.current.calc.compute(own.char.basic).val).toBe(5)
  expect(teams.get(key)!.frames[0].conditionals).toEqual([])
  const abloom = {
    sheet: key,
    name: 'windAbloomDmg',
    dim: 'derivedDmg',
  } as const
  act(() => {
    teams.setTeammate(key, 'Piper', 0)
    teams.setFrame0(key, { ref: abloom })
    teams.setFrameConditional(key, 0, 'anomaly', 'windswept', key, null, 1)
    teams.setFrameConditional(key, 0, key, 'windAbloom', key, null, 3)
  })
  const active = result.current.value
  expect(active).toBeGreaterThan(0)
  act(() => teams.setTeammate(key, 'Anby', 0))
  expect(result.current.ref).toEqual(abloom)
  expect(result.current.value).toBeUndefined()
  expect(result.current.tag).toBeUndefined()
  act(() => teams.setTeammate(key, 'Piper', 0))
  expect(result.current.tag?.name).toBe(abloom.name)
  expect(result.current.value).toBe(active)
})

it('hovers a collapsed description without a React commit and still expands on click', async () => {
  await loadTeamSheets(['Anby'], [])
  const { wrapper } = setup()
  const onRender = vi.fn()
  const view = render(
    <Profiler id="description" onRender={onRender}>
      <DocumentDisplay
        collapse
        document={{ type: 'text', text: 'Skill description' }}
      />
    </Profiler>,
    { wrapper }
  )
  const text = view.getByText('Skill description')
  onRender.mockClear()
  fireEvent.mouseOver(text)
  fireEvent.mouseOut(text)
  expect(onRender).not.toHaveBeenCalled()
  fireEvent.click(text)
  expect(onRender).toHaveBeenCalled()
})

it('highlights matching stats across gear and the stat list without a React commit', async () => {
  const { database, wrapper, character } = setup()
  await loadTeamSheets([character.key], [])
  const wengineId = database.wengines.new(initialWengine('DemaraBatteryMarkII'))
  const id = database.discs.new({
    slotKey: '2',
    setKey: 'AstralVoice',
    rarity: 'S',
    level: 15,
    mainStatKey: 'atk',
    substats: [{ key: 'atk_', upgrades: 2 }],
    location: '',
    lock: false,
    trash: false,
  })
  const onRender = vi.fn()
  const { container } = render(
    <ThemeProvider theme={theme}>
      <CharacterContext.Provider value={character}>
        <Profiler id="stats" onRender={onRender}>
          <div {...statHighlightScope}>
            <CompactDiscCard slotKey="2" disc={database.discs.get(id)!} />
            <CompactWengineCard wengine={database.wengines.get(wengineId)} />
            <CharStatsDisplay />
          </div>
        </Profiler>
      </CharacterContext.Provider>
    </ThemeProvider>,
    { wrapper }
  )
  await waitFor(() =>
    expect(
      container.querySelectorAll('[data-stat="atk"]').length
    ).toBeGreaterThanOrEqual(3)
  )
  const attack = container.querySelectorAll('[data-stat="atk"]')
  const percent = container.querySelector('[data-stat="atk_"]')!
  const hp = container.querySelector('[data-stat="hp"]')!
  const highlight = (el: Element) =>
    getComputedStyle(el).getPropertyValue('--stat-highlight')
  onRender.mockClear()
  fireEvent.mouseOver(percent)
  for (const row of Array.from(attack)) expect(highlight(row)).toBeTruthy()
  expect(highlight(hp)).toBe('')
  fireEvent.mouseOut(percent)
  expect(highlight(attack[0])).toBe('')
  fireEvent.mouseOver(attack[2])
  expect(highlight(percent)).toBeTruthy()
  fireEvent.mouseOut(attack[2])
  expect(highlight(percent)).toBe('')
  expect(onRender).not.toHaveBeenCalled()
})

it('shares live catalog rows across consumers only for the same calculator and agent', async () => {
  const { wrapper } = setup()
  const { result } = renderHook(
    () => {
      const calc = useZzzCalcContext()
      return {
        stats: useCharCatalogRows('Anby', calc),
        target: useCharCatalogRows('Anby', calc),
        other: useCharCatalogRows('Billy', calc),
      }
    },
    { wrapper }
  )
  await waitFor(() => expect(result.current).toBeTruthy())
  const { stats, target, other } = result.current
  expect(
    stats.rows.some(({ entry }) => entry.name === 'BasicAttackTurboVolt_0')
  ).toBe(true)
  expect(other.rows.some(({ entry }) => entry.sheet === 'Anby')).toBe(false)
  expect(stats === target).toBe(true)
  const second = renderHook(
    () => useCharCatalogRows('Anby', useZzzCalcContext()),
    { wrapper }
  )
  await waitFor(() => expect(second.result.current).toBeTruthy())
  expect(second.result.current === stats).toBe(false)
})

it('keeps Mindscape labels stable through unrelated toggles and refreshes them on an Agent edit', async () => {
  await loadTeamSheets(['Anby'], [])
  const { database, wrapper } = setup()
  const label = vi.fn(
    (calc: Calculator) =>
      `Mindscape ${calc.withTag({ src: 'Anby' }).compute(own.char.mindscape).val}`
  )
  const view = render(
    <ThemeProvider theme={theme}>
      <SrcDstDisplayContext.Provider
        value={{ srcDisplay: { Anby: 'Anby' }, dstDisplay: { Anby: 'Anby' } }}
      >
        <ConditionalsDisplay
          conditional={{
            metadata: { type: 'bool', sheet: 'Anby', name: 'test' },
            label,
          }}
        />
      </SrcDstDisplayContext.Provider>
    </ThemeProvider>,
    { wrapper }
  )
  expect(view.getByRole('button', { name: 'Mindscape 0' })).toBeTruthy()
  label.mockClear()
  act(() => {
    database.teams.setFrameConditional(
      'Anby',
      0,
      'enemy',
      'isStunned',
      'Anby',
      null,
      1
    )
  })
  expect(label).not.toHaveBeenCalled()
  act(() => {
    database.chars.set('Anby', { mindscape: 2 })
  })
  expect(view.getByRole('button', { name: 'Mindscape 2' })).toBeTruthy()
})

it('reuses teammate documents until the available buffs change', async () => {
  await loadTeamSheets(['Anby', 'Sunna'], [])
  const { database, wrapper: Equipped } = setup()
  database.chars.getOrCreate('Sunna')
  database.teams.setTeammate('Anby', 'Sunna', 0)
  const sets = {}
  const { result } = renderHook(
    () =>
      useTeammateBuffDisplayData({
        teammateKey: 'Sunna',
        mindscape: useCharacter('Sunna')!.mindscape,
        sets,
        wengine: undefined,
      }),
    {
      wrapper: ({ children }) => (
        <Equipped>
          <TagContext.Provider
            value={{ src: 'Sunna', dst: 'Anby', preset: 'preset0' }}
          >
            {children}
          </TagContext.Provider>
        </Equipped>
      ),
    }
  )
  const original = result.current.kitDocuments
  const listings = result.current.listingOnlyReads
  expect(original.length).toBeGreaterThan(0)
  act(() => {
    database.teams.setFrameConditional(
      'Anby',
      0,
      'enemy',
      'isStunned',
      'Anby',
      null,
      1
    )
  })
  expect(result.current.listingOnlyReads).toBe(listings)
  act(() => {
    database.teams.set('Anby', { enemyDef: 712 })
  })
  expect(result.current.kitDocuments === original).toBe(true)
  act(() => {
    database.chars.set('Sunna', { mindscape: 6 })
  })
  expect(result.current.kitDocuments.length).toBeGreaterThan(original.length)
})

it('retains a preview when a shared disc moves but recalculates its stat edits', async () => {
  await loadTeamSheets(['Anby'], [])
  const { database, wrapper: Equipped, character } = setup()
  const id = database.discs.new({
    slotKey: '2',
    setKey: 'AstralVoice',
    rarity: 'S',
    level: 15,
    mainStatKey: 'atk',
    substats: [{ key: 'atk_', upgrades: 2 }],
    location: '',
    lock: false,
    trash: false,
  })
  const discIds = { ...character.equippedDiscs, '2': id }
  const { result } = renderHook(useZzzCalcContext, {
    wrapper: ({ children }) => (
      <Equipped>
        <BuildCalcProvider discIds={discIds}>{children}</BuildCalcProvider>
      </Equipped>
    ),
  })
  const preview = result.current!
  const before = preview.compute(own.final.atk).val
  act(() => {
    database.discs.set(id, { location: 'Anby' })
  })
  expect(result.current === preview).toBe(true)
  act(() => {
    database.discs.set(id, { substats: [{ key: 'atk_', upgrades: 3 }] })
  })
  expect(result.current!.compute(own.final.atk).val).toBeGreaterThan(before)
})

it('keeps a preview calculator across unrelated equips and tracks its gear, Agent and team', async () => {
  await loadTeamSheets(['Anby', 'Sunna'], ['DemaraBatteryMarkII'])
  const { database, wrapper: Equipped, character } = setup()
  const { teams, chars, wengines } = database
  const wengineId = wengines.new(initialWengine('DemaraBatteryMarkII'))
  const other = wengines.new(initialWengine('DemaraBatteryMarkII'))
  chars.getOrCreate('Sunna')
  teams.setTeammate('Anby', 'Sunna', 0)
  const { result } = renderHook(useZzzCalcContext, {
    wrapper: ({ children }) => (
      <Equipped>
        <BuildCalcProvider
          discIds={character.equippedDiscs}
          wengineId={wengineId}
        >
          {children}
        </BuildCalcProvider>
      </Equipped>
    ),
  })
  const preview = result.current!
  const attack = () => result.current!.compute(own.final.atk).val
  const before = attack()
  act(() => {
    wengines.set(other, { location: 'Anby' })
  })
  expect(chars.get('Anby')?.equippedWengine).toBe(other)
  expect(result.current === preview).toBe(true)
  act(() => {
    wengines.set(wengineId, { location: 'Anby' })
  })
  expect(result.current === preview).toBe(true)
  act(() => {
    wengines.set(wengineId, { level: 1, modification: 0 })
  })
  expect(attack()).not.toBe(before)
  act(() => {
    chars.set('Anby', { mindscape: 2 })
  })
  expect(result.current!.compute(own.char.mindscape).val).toBe(2)
  act(() => {
    chars.set('Sunna', { mindscape: 3 })
  })
  expect(
    result.current!.compute(own.char.mindscape.withTag({ src: 'Sunna' })).val
  ).toBe(3)
  const teammateLevel = () =>
    result.current!.compute(own.wengine.lvl.withTag({ src: 'Sunna' })).val
  act(() => {
    wengines.set(other, { location: 'Sunna' })
  })
  expect(teammateLevel()).toBe(wengines.get(other)!.level)
  act(() => {
    wengines.set(other, { level: 1, modification: 0 })
  })
  expect(teammateLevel()).toBe(1)
  act(() => {
    teams.set('Anby', { enemyDef: 712 })
  })
  expect(result.current!.compute(enemy.common.def).val).toBe(712)
})

// Dialyn's Additional Ability: 320% ATK of the Attack Agent before Dialyn
// (char_Dialyn_gen.json:272), who is the last teammate on Dialyn's page
it('reads the previous squad member of Dialyn from the saved squad and its gear', async () => {
  await loadTeamSheets(
    ['Dialyn', 'Billy', 'Soldier11', 'Nicole'],
    ['DemaraBatteryMarkII']
  )
  const { database, wrapper } = setup('Dialyn')
  const { teams, chars, wengines } = database
  const { result } = renderHook(useZzzCalcContext, { wrapper })
  const bonus = () =>
    result.current!.compute(
      read(Dialyn.buffs.ability_prevMember_dmg.tag, undefined)
    ).val
  const billyAtk = () =>
    result.current!.compute(own.final.atk.withTag({ src: 'Billy' })).val
  const setSquad = (...teammates: CharacterKey[]) =>
    act(() => {
      teams.set('Dialyn', {
        teammates: ['Dialyn' as const, ...teammates].map((characterKey) => ({
          characterKey,
        })),
      })
    })
  expect(bonus()).toBe(0)

  // Agents who are on the team but not in the database
  setSquad('Billy')
  expect(bonus()).toBe(0)
  act(() => {
    chars.getOrCreate('Soldier11')
  })
  setSquad('Soldier11', 'Billy')
  expect(bonus()).toBe(0)

  act(() => {
    chars.getOrCreate('Billy')
    chars.getOrCreate('Nicole')
  })
  const bare = billyAtk()
  expect(bare).toBeGreaterThan(0)
  expect(bonus()).toBeCloseTo(3.2 * bare)
  setSquad('Nicole', 'Billy')
  expect(bonus()).toBeCloseTo(3.2 * bare)
  act(() => {
    wengines.new({
      ...initialWengine('DemaraBatteryMarkII'),
      location: 'Billy',
    })
  })
  expect(billyAtk()).toBeGreaterThan(bare)
  expect(bonus()).toBeCloseTo(3.2 * billyAtk())
  const engine = billyAtk()
  act(() => {
    database.discs.new({
      slotKey: '2',
      setKey: 'AstralVoice',
      rarity: 'S',
      level: 15,
      mainStatKey: 'atk',
      substats: [],
      location: 'Billy',
      lock: false,
      trash: false,
    })
  })
  expect(billyAtk()).toBeGreaterThan(engine)
  expect(bonus()).toBeCloseTo(3.2 * billyAtk())
  setSquad('Billy', 'Nicole')
  expect(bonus()).toBe(0)
  setSquad('Billy')
  expect(bonus()).toBeCloseTo(3.2 * billyAtk())
})

// Billy's stacks of The Brimstone only raise Billy's ATK, which Dialyn reads
it('offers the own ATK buffs of the previous squad member of Dialyn on their card', async () => {
  await loadTeamSheets(['Dialyn', 'Billy', 'Nicole'], ['TheBrimstone'])
  const { database, wrapper: Equipped } = setup('Dialyn')
  const { teams, chars, wengines } = database
  chars.getOrCreate('Nicole')
  chars.set('Billy', { level: 60, promotion: 5 })
  wengines.new({ ...initialWengine('TheBrimstone'), location: 'Billy' })
  const setSquad = (...teammates: CharacterKey[]) =>
    teams.set('Dialyn', {
      teammates: ['Dialyn' as const, ...teammates].map((characterKey) => ({
        characterKey,
      })),
    })
  setSquad('Nicole', 'Billy')
  const sets = {}
  const { result } = renderHook(
    () => ({
      calc: useZzzCalcContext()!,
      card: useTeammateBuffDisplayData({
        teammateKey: 'Billy',
        mindscape: 0,
        sets,
        wengine: useWengine(useCharacter('Billy')!.equippedWengine),
      }),
    }),
    {
      wrapper: ({ children }) => (
        <Equipped>
          <TagContext.Provider
            value={{ src: 'Billy', dst: 'Dialyn', preset: 'preset0' }}
          >
            {children}
          </TagContext.Provider>
        </Equipped>
      ),
    }
  )
  const settings = () =>
    [
      ...result.current.card.wengineDocuments,
      ...result.current.card.kitDocuments,
    ].map(
      (document) =>
        document.type === 'conditional' && document.conditional.metadata.name
    )
  const bonus = () =>
    result.current.calc
      .withTag({ src: 'Dialyn', dst: 'Dialyn' })
      .compute(read(Dialyn.buffs.ability_prevMember_dmg.tag, undefined)).val
  const atk = () =>
    result.current.calc.withTag({ src: 'Billy' }).compute(own.final.atk).val
  expect(settings()).toEqual(['hit_basic_dash_dodge'])
  const [bare, bareAtk] = [bonus(), atk()]
  // As the teammate card saves it
  act(() => {
    teams.setFrameConditional(
      'Dialyn',
      0,
      'TheBrimstone',
      'hit_basic_dash_dodge',
      'Billy',
      null,
      8
    )
  })
  expect(atk()).toBeGreaterThan(bareAtk)
  expect(bonus()).toBeGreaterThan(bare)
  expect(bonus()).toBeCloseTo(3.2 * atk())
  // Dialyn doesn't read Billy's ATK here
  act(() => {
    setSquad('Billy', 'Nicole')
  })
  expect(settings()).toEqual([])
})

it('preserves the calculator across target and config edits, and applies combat changes', async () => {
  const { database, wrapper } = setup()
  const { teams } = database
  const { result } = renderHook(useZzzCalcContext, { wrapper })
  await waitFor(() => expect(result.current).toBeTruthy())
  const initial = result.current!
  const atk = initial.compute(own.final.atk).val
  act(() => {
    teams.setFrame0('Anby', {
      ref: { sheet: 'stat', name: 'atk', dim: 'final' },
      multiplier: 2,
      description: 'Double',
    })
  })
  expect(result.current === initial).toBe(true)
  act(() => {
    teams.setTeammateOptConfigId('Anby', 'Anby', database.optConfigs.new({}))
  })
  expect(result.current === initial).toBe(true)
  act(() => {
    teams.setFrameBonusStat('Anby', 0, { q: 'atk', qt: 'combat' }, 100, false)
  })
  expect(result.current!.compute(own.final.atk).val).toBeCloseTo(atk + 100)
  act(() => {
    teams.set('Anby', { enemyDef: 800 })
  })
  expect(result.current!.compute(enemy.common.def).val).toBe(800)
  const beforeStun = result.current
  act(() => {
    teams.setFrameConditional('Anby', 0, 'enemy', 'isStunned', 'Anby', null, 1)
  })
  expect(result.current === beforeStun).toBe(false)
})

function openSheet(
  storage: SandboxStorage,
  source: CharacterKey,
  main: CharacterKey = source,
  stats?: ReactNode,
  ...others: CharacterKey[]
) {
  const { wrapper, database } = setup(main, storage)
  const sources = [source, ...others]
  const srcDisplay = Object.fromEntries(sources.map((key) => [key, key]))
  function Comparison() {
    const team = useTeam(main)!
    const score = useEquippedOptTargetValue()
    // Content that suspended shows before its effects subscribe to the squad, and
    // a click in between is saved but not shown yet. Effects run together, so the
    // score waits for its own: once it shows, the sheet follows the squad.
    const [ready, setReady] = useState(false)
    useEffect(() => setReady(true), [])
    return (
      <ThemeProvider theme={theme}>
        {ready && <output>{score}</output>}
        {stats}
        <SrcDstDisplayContext.Provider
          value={{ srcDisplay, dstDisplay: {}, showSrcPicker: false }}
        >
          <SetConditionalContext.Provider
            value={(sheet, name, src, dst, value) => {
              const owner = sources.find((key) => sheet === key && src === key)
              if (owner && dst === null)
                database.teams.setFrameConditional(
                  main,
                  0,
                  owner,
                  name,
                  owner,
                  dst,
                  value
                )
            }}
          >
            <ConditionalValuesContext.Provider
              value={team.frames[0].conditionals}
            >
              {sources.map((key) =>
                main === key ? (
                  <CharMechanicsGroupedDisplay key={key} charKey={key} />
                ) : (
                  <TagContext.Provider
                    key={key}
                    value={{ src: key, dst: main, preset: 'preset0' }}
                  >
                    <TeamBuffs teammateKey={key} />
                  </TagContext.Provider>
                )
              )}
            </ConditionalValuesContext.Provider>
          </SetConditionalContext.Provider>
        </SrcDstDisplayContext.Provider>
      </ThemeProvider>
    )
  }
  const view = render(<Comparison />, { wrapper })
  return {
    view,
    wrapper,
    database,
    score() {
      const value = view.getByRole('status').textContent
      return value ? Number(value) : undefined
    },
  }
}

// 3.4 Aria.json and Anby.json:7–34, char_Aria_gen.json:138–141,217,232–240.
// ZenlessData e3945772 AbilityConfigTemplateTb 15011401/2 and BuffTemplateTb
// Ether_System / Electric_System. 151 Mastery gives 50.5% rate at 25% DMG.
it('saves Moment independently of Veil and matches Abloom on the sheet and in Optimize', async () => {
  await loadTeamSheets(['Aria', 'Anby'], [])
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  i18n.addResourceBundle('en', 'char_Aria_gen', aria)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Aria', storage)
  database.chars.set('Aria', { promotion: 5, core: 6, mindscape: 1 })
  database.teams.setFrame0('Aria', {
    ref: { sheet: 'Aria', name: 'perfectPitchAbloomDmg', dim: 'derivedDmg' },
  })
  const moment = /Moment of Delusion active/
  const veil = /Ether Veil: Delusion Reprise active/
  const locked = openSheet(storage, 'Aria')
  expect(locked.view.queryByRole('button', { name: moment })).toBeNull()
  expect(
    locked.view.getByText('Perfect Pitch Abloom CRIT Rate').closest('li')!
      .textContent
  ).toContain('50.5%')
  expect(
    locked.view.getByText('Perfect Pitch Abloom CRIT DMG').closest('li')!
      .textContent
  ).toContain('25%')
  locked.view.unmount()
  locked.database.chars.set('Aria', { mindscape: 2 })
  let state = openSheet(storage, 'Aria')
  const toggle = (name: RegExp) =>
    fireEvent.click(state.view.getByRole('button', { name }))
  const check = (damage: number, ignore: string) => {
    expect(
      state.view
        .getByText('Attack and Perfect Pitch Abloom DEF ignore')
        .closest('li')!.textContent
    ).toContain(ignore)
    expect(
      state.view.getByText('Perfect Pitch Abloom DMG').closest('li')!
        .textContent
    ).toContain(valueString(damage))
    expect(state.score()).toBeCloseTo(damage, 6)
  }
  const normal = 794 / (794 + 953 * 0.84)
  const active = 794 / (794 + 953 * 0.76)
  const self = (124 + 59 * 7.4992 + 222 + 75) * 0.625 * 2.06 * 2 * 4.1525
  check(self * normal * 1.12625, '16%')
  toggle(moment)
  check(self * active * 1.12625, '24%')
  const { chars, teams } = state.database
  chars.getOrCreate('Anby')
  chars.set('Anby', { promotion: 5, core: 6 })
  act(() => teams.setTeammate('Aria', 'Anby', 0))
  fireEvent.change(state.view.getByLabelText('Perfect Pitch Abloom source'), {
    target: { value: allStats.char.Anby.id },
  })
  const shock = (bonus: number) =>
    (95 + 59 * 5.423 + 169 + 75 + bonus) * 1.25 * 0.93 * 2 * 2.1593
  check(shock(0) * active * 1.12625, '24%')
  toggle(veil)
  check(shock(50) * active * 1.12625, '24%')
  state.view.unmount()
  state = openSheet(storage, 'Aria')
  check(shock(50) * active * 1.12625, '24%')
  toggle(moment)
  check(shock(50) * normal * 1.12625, '16%')
  toggle(veil)
  check(shock(0) * normal * 1.12625, '16%')
  act(() => state.database.teams.setFrame0('Aria', { critMode: 'nonCrit' }))
  check(shock(0) * normal, '16%')
  act(() => state.database.teams.setFrame0('Aria', { critMode: 'crit' }))
  check(shock(0) * normal * 1.25, '16%')
  // Aria.json:80–86. The direct Lv. 1 third hit deals 275% of Aria's ATK.
  act(() =>
    state.database.teams.setFrame0('Aria', {
      ref: {
        sheet: 'Aria',
        name: 'BasicAttackPerfectPitch_2',
        dim: 'standardDmg',
      },
      critMode: 'nonCrit',
    })
  )
  const direct = (124 + 59 * 7.4992 + 222 + 75) * 2.75
  for (const def of [normal, active]) {
    if (def === active) toggle(moment)
    const row = state.view
      .getAllByText('Charge Level Three Attack')
      .find((el) => el.closest('li'))!
    expect(row.closest('li')!.textContent).toContain(valueString(direct * def))
    expect(state.score()).toBeCloseTo(direct * def, 6)
  }
}, 30000)

// 3.4 Aria.json:7–34, char_Aria_gen.json:216 and ZenlessData e3945772
// Aria_UniqueSkill.json:123–135,443–515. At Core F, 151 initial Mastery
// contributes 415.25% of Ether_System (BuffTemplateTb.json, 62.5% ATK).
it('reloads one Perfect Pitch Abloom in Optimize and shows its source, share and damage', async () => {
  await loadTeamSheets(['Aria', 'Anby', 'Anton', 'Billy'], [])
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  i18n.addResourceBundle('en', 'char_Aria_gen', aria)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Aria', storage)
  database.chars.set('Aria', { promotion: 5, core: 6 })
  const ref = {
    sheet: 'Aria',
    name: 'perfectPitchAbloomDmg',
    dim: 'derivedDmg',
  } as const
  database.teams.setFrame0('Aria', { ref })
  const {
    view,
    score: equippedScore,
    database: { teams, chars },
  } = openSheet(storage, 'Aria')
  expect(teams.get('Aria')!.frames[0].ref).toEqual(ref)
  const tick =
    (124 + 59 * 7.4992 + 222 + 75) * 0.625 * 2.06 * 2 * (794 / (794 + 953))
  const check = (share: string, damage: number, source = 'Aria · Ether') => {
    expect(view.container.textContent).toContain(source)
    expect(
      view.getByText('Share of original Anomaly DMG').closest('li')!.textContent
    ).toContain(share)
    expect(
      view.getByText('Perfect Pitch Abloom DMG').closest('li')!.textContent
    ).toContain(valueString(damage))
    expect(equippedScore()).toBeCloseTo(damage, 6)
  }
  check('415.25%', tick * 4.1525)
  act(() => {
    teams.setFrameBonusStat(
      'Aria',
      0,
      { q: 'anomMas', qt: 'combat' },
      20,
      false
    )
  })
  check('415.25%', tick * 4.1525)
  // Three initial points add 8.25 percentage points. Use a distinct enemy
  // multiplier so it cannot substitute for the Core's 50% Stun bonus.
  act(() => {
    teams.setFrameBonusStat(
      'Aria',
      0,
      { q: 'anomMas', qt: 'initial' },
      3,
      false
    )
  })
  check('423.50%', tick * 4.235)
  act(() => {
    teams.set('Aria', { enemyStunMultiplier: 175 })
    teams.setFrameConditional('Aria', 0, 'enemy', 'isStunned', 'Aria', null, 1)
  })
  check('635.25%', tick * 6.3525 * 1.75)
  chars.getOrCreate('Anby')
  chars.set('Anby', { promotion: 5, core: 6 })
  act(() => teams.setTeammate('Aria', 'Anby', 0))
  expect(view.container.textContent).toContain('Multiple possible sources')
  expect(view.queryByText('Perfect Pitch Abloom DMG')).toBeNull()
  expect(equippedScore()).toBeUndefined()
  const choose = (value: string) =>
    fireEvent.change(view.getByLabelText('Perfect Pitch Abloom source'), {
      target: { value },
    })
  expect(view.container.textContent).toContain(
    'One agent supplies all Anomaly Buildup'
  )
  choose(allStats.char.Aria.id)
  check('635.25%', tick * 6.3525 * 1.75)
  choose(allStats.char.Anby.id)
  // 3.4 Anby.json:7–34, Electric_System 125% (BuffTemplateTb.json:40–334).
  // char_Aria_gen.json:217, 14.3% per ten points, 154 Mastery and Stun.
  const shock =
    (95 + 59 * 5.423 + 169 + 75) * 1.25 * 0.93 * 2 * (794 / (794 + 953))
  const expected = shock * 3.3033 * 1.75
  check('330.33%', expected, 'Anby · Electric')
  act(() => chars.set('Anby', { level: 59 }))
  expect(view.container.textContent).toContain('different levels')
  expect(view.queryByText('Perfect Pitch Abloom DMG')).toBeNull()
  expect(view.container.textContent).toContain('330.33%')
  expect(equippedScore()).toBeUndefined()
  act(() => chars.set('Anby', { level: 60, core: 6 }))
  check('330.33%', expected, 'Anby · Electric')
  view.unmount()

  const restored = setup('Aria', storage)
  const db = restored.database
  const saved = db.teams.get('Aria')!.frames[0]
  expect(saved.ref).toEqual(ref)
  expect(saved.conditionals).toContainEqual({
    sheet: 'Aria',
    src: 'Aria',
    dst: null,
    condKey: 'abloomContributor',
    condValue: Number(allStats.char.Anby.id),
  })
  const score = renderHook(useEquippedOptTargetValue, {
    wrapper: restored.wrapper,
  })
  expect(score.result.current).toBeCloseTo(expected, 6)
  db.chars.getOrCreate('Billy')
  db.chars.getOrCreate('Anton')
  act(() => db.teams.setTeammate('Aria', 'Billy', 1))
  act(() =>
    db.teams.set('Aria', ({ teammates: [aria, anby, billy] }) => ({
      teammates: [aria, billy, anby],
    }))
  )
  expect(score.result.current).toBeCloseTo(expected, 6)
  act(() => db.teams.setTeammate('Aria', 'Anton', 1))
  expect(score.result.current).toBeUndefined()
  act(() => db.teams.setTeammate('Aria', null, 1))
  act(() => db.teams.setTeammate('Aria', null, 0))
  expect(score.result.current).toBeUndefined()
  act(() =>
    db.teams.setFrameConditional(
      'Aria',
      0,
      'Aria',
      'abloomContributor',
      'Aria',
      null,
      0
    )
  )
  expect(score.result.current).toBeCloseTo(tick * 6.3525 * 1.75, 6)
}, 20000)

it('keeps saved ordinary Luminize targets in sync with the sheet after a legacy reload', async () => {
  await loadTeamSheets(['Remielle', 'Jane', 'Yanagi'], [])
  i18n.addResourceBundle('en', 'char_Remielle', english)
  i18n.addResourceBundle('en', 'char_Remielle_gen', remielle)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const key = 'Remielle'
  const names = [
    'assist_luminize_dmg',
    'ult_luminize_dmg',
    'basic_rainbowsEnd_luminize_dmg',
    'basic_fleetingGrace_luminize_dmg',
  ] as const
  const ref = (name: (typeof names)[number]) =>
    ({ sheet: key, name, dim: 'derivedDmg' }) as const
  storage.set('zzz_team_Remielle', {
    teammates: [{ characterKey: key }, { characterKey: 'Jane' }],
    frames: [
      {
        ref: ref(names[0]),
        conditionals: [
          {
            sheet: key,
            src: key,
            dst: null,
            condKey: 'voidflareAnomalyDmg',
            condValue: 12345,
          },
        ],
      },
    ],
  })
  const { database, wrapper } = setup(key, storage)
  database.chars.getOrCreate('Jane')
  database.chars.getOrCreate('Yanagi')
  const { teams } = database
  const { result } = renderHook(useEquippedOptTargetValue, { wrapper })
  const view = render(
    <ThemeProvider theme={theme}>
      <SrcDstDisplayContext.Provider
        value={{ srcDisplay: { Remielle: key }, dstDisplay: {} }}
      >
        <SetConditionalContext.Provider value={vi.fn()}>
          <ConditionalValuesContext.Provider
            value={teams.get(key)!.frames[0].conditionals}
          >
            <CharMechanicsGroupedDisplay charKey={key} />
          </ConditionalValuesContext.Provider>
        </SetConditionalContext.Provider>
      </SrcDstDisplayContext.Provider>
    </ThemeProvider>,
    { wrapper }
  )
  expect(view.container.textContent).toContain('Jane · Physical')
  expect(view.container.textContent).toContain('12345')
  for (const name of names) {
    act(() => teams.setFrame0(key, { ref: ref(name) }))
    expect(result.current).toBeGreaterThan(0)
    expect(view.getByText(english[name]).closest('li')!.textContent).toContain(
      valueString(result.current!)
    )
  }
  act(() => teams.setTeammate(key, 'Yanagi', 1))
  expect(result.current).toBeUndefined()
  expect(view.container.textContent).toContain('Multiple possible sources')
  expect(view.queryByText(english[names[0]])).toBeNull()
  act(() =>
    teams.setFrameConditional(
      key,
      0,
      key,
      'voidflareContributor',
      key,
      null,
      Number(allStats.char.Jane.id)
    )
  )
  expect(result.current).toBeGreaterThan(0)
  act(() => teams.setTeammate(key, null, 0))
  expect(result.current).toBeUndefined()
  expect(view.container.textContent).toContain('saved source is no longer')
  const empty = Remielle.conditionals.storedVoidflares.list.indexOf('0') + 1
  act(() =>
    teams.setFrameConditional(key, 0, key, 'storedVoidflares', key, null, empty)
  )
  expect(result.current).toBe(0)
  expect(view.container.textContent).toContain('No stored Voidflares')
  for (const name of names)
    expect(view.getByText(english[name]).closest('li')!.textContent).toContain(
      '0'
    )
}, 20000)

it('lists enabled custom bonus stats apart from the default stats', async () => {
  const key = 'Anby'
  addSourceNames()
  await loadTeamSheets([key], [])
  const { database, wrapper } = setup(key)
  database.teams.setFrame0(key, {
    bonusStats: [
      { tag: { qt: 'base', q: 'crit_' }, value: 10, disabled: false },
      { tag: { qt: 'combat', q: 'crit_' }, value: 20, disabled: true },
      { tag: { qt: 'combat', q: 'crit_dmg_' }, value: 40, disabled: true },
      {
        tag: { qt: 'combat', q: 'dmg_', damageType1: 'basic' },
        value: 25,
        disabled: false,
      },
    ],
  })
  const fieldRef = hitTag(key, 'BasicAttackTurboVolt_0:standardDmg')
  render(
    <ThemeProvider theme={theme}>
      <FieldsDisplay fields={[{ title: 'Hit', fieldRef }]} />
    </ThemeProvider>,
    { wrapper }
  )
  const { sources } = openRenderedPanel()
  expect(sources('CRIT Rate 15.0%').sort()).toEqual([
    'Base stat 5%',
    'Custom bonus stats 10%',
  ])
  expect(sources('CRIT DMG 50%')).toEqual(['Base stat 50%'])
  expect(sources(/ DMG Bonus 25/)).toEqual(['Custom bonus stats 25%'])
})

// #404. One hit used to add up every active Abloom source, so a team saved
// before the split can still name it as its target.
const combinedAbloom = (key: CharacterKey) => ({
  sheet: key,
  name: 'abloomDmgInst',
  dim: 'anomalyDmg',
})
type SavedSettings = Partial<
  Record<CharacterKey | 'anomaly', Record<string, number>>
>
const agentId = (key: CharacterKey) => Number(allStats.char[key].id)
const keptSettings = {
  multiplier: 2.5,
  critMode: 'crit',
  bonusStats: [
    { tag: { q: 'atk_', qt: 'combat' }, value: 20, disabled: false },
  ],
  enemyStats: [{ tag: { q: 'res_' }, value: 10 }],
  description: 'Old Abloom team',
} as const

/** Reopens a saved squad, its first member being the main Agent */
async function openSavedTarget(
  members: CharacterKey[],
  settings: SavedSettings,
  ref: object,
  mindscapes: Partial<Record<CharacterKey, number>> = {}
) {
  const [key] = members
  await loadTeamSheets(members, [])
  const storage = new SandboxStorage()
  const roster = new ZzzDatabase(1, storage)
  for (const member of members) {
    roster.chars.getOrCreate(member)
    // Burnice's and Grace's Abloom need Potential Lv. 1
    roster.chars.set(member, {
      mindscape: mindscapes[member] ?? 0,
      potential: 1,
    })
  }
  const conditionals = Object.entries(settings).flatMap(([sheet, conds]) =>
    Object.entries(conds).map(([condKey, condValue]) => ({
      sheet,
      src: sheet === 'anomaly' ? key : sheet,
      dst: null,
      condKey,
      condValue,
    }))
  )
  storage.set(`zzz_team_${key}`, {
    teammates: members.map((characterKey) => ({ characterKey })),
    frames: [{ ...keptSettings, conditionals, ref }],
    enemyDef: 800,
    enemyStunMultiplier: 175,
  })
  const open = () => {
    const { database, wrapper } = setup(key, storage)
    const { result, unmount } = renderHook(
      () => ({
        ...useResolvedOptTarget(),
        value: useEquippedOptTargetValue(),
      }),
      { wrapper }
    )
    return { result, unmount, team: () => database.teams.get(key)! }
  }
  const first = open()
  const { ref: shown, tag, value } = first.result.current
  const team = first.team()
  first.unmount()
  // Later visits read what the first one saved
  const second = open()
  expect(second.result.current.value).toBe(value)
  expect(second.team()).toEqual(team)
  second.unmount()

  expect(team).toMatchObject({
    enemyDef: 800,
    enemyStunMultiplier: 175,
    frames: [{ ...keptSettings, conditionals }],
  })
  return { shown, tag, value, saved: team.frames[0].ref }
}

/** The Abloom hits that gained their Wind share after the split (#644) */
const laterWindAblooms = [
  ['Vivian', 'coreAbloomDmg'],
  ['Burnice', 'exSpecialAbloomDmg'],
  ['Grace', 'grenadeAbloomDmg'],
] as const

type MovedTarget = [
  when: string,
  members: CharacterKey[],
  settings: SavedSettings,
  source: [CharacterKey, string],
  mindscapes?: Partial<Record<CharacterKey, number>>,
]
it.each<MovedTarget>([
  [
    'the only setting on',
    ['Piper', 'Phoenix'],
    { Phoenix: { basicAbloom: 1 } },
    ['Phoenix', 'basicAbloomDmg'],
  ],
  [
    'the main Agent’s own source',
    ['Burnice', 'Piper'],
    { Burnice: { abloom: 1 } },
    ['Burnice', 'exSpecialAbloomDmg'],
  ],
  [
    'the only unlocked source, leaving out Phoenix’s M4 at M3',
    ['Piper', 'Phoenix'],
    { Phoenix: { ultAbloom: 1, m4Abloom: 1 } },
    ['Phoenix', 'ultAbloomDmg'],
    { Phoenix: 3 },
  ],
  [
    'the unlocked M4 source',
    ['Piper', 'Phoenix'],
    { Phoenix: { m4Abloom: 1 } },
    ['Phoenix', 'm4AbloomDmg'],
    { Phoenix: 4 },
  ],
  // The old hit had no Wind share of Vivian's, Burnice's or Grace's Abloom:
  // #644 added those after the split. Phoenix's was all it held for Roxy.
  ...laterWindAblooms.map(
    ([key]): MovedTarget => [
      `Phoenix’s source, ignoring ${key}’s Wind Abloom`,
      ['Roxy', key, 'Phoenix'],
      { [key]: { abloom: 1 }, Phoenix: { basicAbloom: 1 } },
      ['Phoenix', 'basicAbloomDmg'],
    ]
  ),
  [
    'the only source besides Velina’s own Wind Abloom',
    ['Velina', 'Phoenix'],
    {
      Velina: { windAbloom: 1, windContributor: agentId('Velina') },
      anomaly: { windswept: 1 },
      Phoenix: { basicAbloom: 1 },
    },
    ['Phoenix', 'basicAbloomDmg'],
  ],
  [
    'the only source besides Aria’s own Perfect Pitch Abloom',
    ['Aria', 'Vivian'],
    { Aria: { abloomContributor: agentId('Aria') }, Vivian: { abloom: 1 } },
    ['Vivian', 'coreAbloomDmg'],
  ],
  [
    'the source of the Agent still in the squad',
    ['Miyabi', 'Grace'],
    { Vivian: { abloom: 1 }, Grace: { abloom: 1 } },
    ['Grace', 'grenadeAbloomDmg'],
  ],
])(
  'moves a saved combined Abloom target to %s',
  async (_, members, settings, [sheet, name], mindscapes) => {
    const ref = { sheet, name, dim: 'anomalyDmg' }
    const moved = await openSavedTarget(
      members,
      settings,
      combinedAbloom(members[0]),
      mindscapes
    )
    expect(moved.shown).toEqual(ref)
    expect(moved.saved).toEqual(ref)
    expect(moved.value).toBeGreaterThan(0)
    const picked = await openSavedTarget(members, settings, ref, mindscapes)
    expect(moved.value).toBe(picked.value)
  }
)

type MissingTarget = [
  when: string,
  members: CharacterKey[],
  settings: SavedSettings,
  mindscapes?: Partial<Record<CharacterKey, number>>,
]
it.each<MissingTarget>([
  ['no source is on', ['Piper', 'Phoenix', 'Vivian'], {}],
  [
    'one Agent has two sources on',
    ['Phoenix'],
    { Phoenix: { basicAbloom: 1, ultAbloom: 1 } },
  ],
  [
    'two Agents have a source on',
    ['Piper', 'Vivian', 'Burnice'],
    { Vivian: { abloom: 1 }, Burnice: { abloom: 1 } },
  ],
  [
    'the only source on is locked by its Mindscape',
    ['Piper', 'Phoenix'],
    { Phoenix: { m4Abloom: 1 } },
    { Phoenix: 3 },
  ],
  [
    'the only source on doesn’t cover the main Agent’s attribute',
    ['Remielle', 'Vivian'],
    { Vivian: { abloom: 1 } },
  ],
  ...laterWindAblooms.map(
    ([key]): MissingTarget => [
      `only ${key}’s Wind Abloom, added after the split, is on`,
      ['Roxy', key],
      { [key]: { abloom: 1 } },
    ]
  ),
  [
    'a Wind Agent has two of Phoenix’s sources on',
    ['Roxy', 'Vivian', 'Phoenix'],
    { Vivian: { abloom: 1 }, Phoenix: { basicAbloom: 1, ultAbloom: 1 } },
  ],
  [
    'only Velina’s own Wind Abloom is on',
    ['Velina', 'Vivian'],
    {
      Velina: { windAbloom: 1, windContributor: agentId('Velina') },
      anomaly: { windswept: 1 },
    },
  ],
  [
    'only Aria’s own Perfect Pitch Abloom is on',
    ['Aria', 'Vivian'],
    { Aria: { abloomContributor: agentId('Aria') } },
  ],
])(
  'replaces a saved combined Abloom target with the recommended one when %s',
  async (_, members, settings, mindscapes) => {
    const state = await openSavedTarget(
      members,
      settings,
      combinedAbloom(members[0]),
      mindscapes
    )
    expect(state.shown).toEqual(recommendedTarget(members[0]))
    expect(state.value).toBeGreaterThan(0)
    expect(state.saved).toBeUndefined()
  }
)

it.each(laterWindAblooms)(
  'keeps a target saved on %s’s Wind Abloom since the split',
  async (sheet, name) => {
    const ref = { sheet, name, dim: 'anomalyDmg' }
    const { shown, saved, value } = await openSavedTarget(
      ['Roxy', sheet, 'Phoenix'],
      { [sheet]: { abloom: 1 }, Phoenix: { basicAbloom: 1 } },
      ref
    )
    expect(shown).toEqual(ref)
    expect(saved).toEqual(ref)
    expect(value).toBeGreaterThan(0)
  }
)

it.each<[CharacterKey, SavedSettings, name: string, dim: string]>([
  [
    'Velina',
    {
      Velina: { windAbloom: 1, windContributor: agentId('Velina') },
      anomaly: { windswept: 1 },
    },
    'windAbloomDmg',
    'derivedDmg',
  ],
  [
    'Aria',
    { Aria: { abloomContributor: agentId('Aria') } },
    'perfectPitchAbloomDmg',
    'derivedDmg',
  ],
])(
  'keeps a target saved on %s’s own Abloom next to an active source',
  async (key, settings, name, dim) => {
    const ref = { sheet: key, name, dim }
    const alone = await openSavedTarget([key], settings, ref)
    const joined = await openSavedTarget(
      [key, 'Phoenix'],
      { ...settings, Phoenix: { basicAbloom: 1 } },
      ref
    )
    for (const { shown, saved, value } of [alone, joined]) {
      expect(shown).toEqual(ref)
      expect(saved).toEqual(ref)
      expect(value).toBeGreaterThan(0)
    }
  }
)

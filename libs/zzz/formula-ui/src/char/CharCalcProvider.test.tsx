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
} from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTeam,
  useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { enemy, own, recommendedTarget } from '@genshin-optimizer/zzz/formula'
import * as Dialyn from '@genshin-optimizer/zzz/formula/meta/char/Dialyn'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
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
import { expect, it, vi } from 'vitest'
import anby from '../../../dm-localization/assets/locales/en/char_Anby_gen.json'
import aria from '../../../dm-localization/assets/locales/en/char_Aria_gen.json'
import lucia from '../../../dm-localization/assets/locales/en/char_Lucia_gen.json'
import remielle from '../../../dm-localization/assets/locales/en/char_Remielle_gen.json'
import sunna from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import yidhari from '../../../dm-localization/assets/locales/en/char_Yidhari_gen.json'
import zhao from '../../../dm-localization/assets/locales/en/char_Zhao_gen.json'
import ariaLabels from '../../../localization/assets/locales/en/char_Aria.json'
import luciaLabels from '../../../localization/assets/locales/en/char_Lucia.json'
import sunnaLabels from '../../../localization/assets/locales/en/char_Sunna.json'
import yidhariLabels from '../../../localization/assets/locales/en/char_Yidhari.json'
import zhaoLabels from '../../../localization/assets/locales/en/char_Zhao.json'
import sheetLabels from '../../../localization/assets/locales/en/sheet.json'
import { refFromJoinedRow } from '../catalogListing'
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
import { useLuminizeTargetNotices } from './OrdinaryLuminizeStatus'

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

// 3.4 char_Aria_gen.json ability. At 10s, Collaborative Stage adds 3s
// to Nicole’s Corruption, taking Ether Disorder from 450% to 825%.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L151-L187
it('updates Nicole’s equipped Ether Disorder score and Aria’s teammate card together', async () => {
  await loadTeamSheets(['Nicole', 'Aria'], [])
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  const { database, wrapper } = setup('Nicole')
  const { teams, chars } = database
  chars.getOrCreate('Aria')
  teams.setTargetHit('Nicole', {
    sheet: 'Nicole',
    name: 'disorderDmgInst_ether',
    dim: 'anomalyDmg',
  })
  teams.setConditional(
    'Nicole',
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
// (char_Yanagi_gen.json core). The 25% Fire DMG bonus is synthetic.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L596-L631
it('keeps Fire and additive Disorder bonuses on Sunbringer’s Optimize target', async () => {
  const key = 'Sunbringer'
  await loadTeamSheets([key, 'Yanagi'], [])
  const { database, wrapper } = setup(key)
  const { teams, chars } = database
  chars.getOrCreate('Yanagi')
  chars.set('Yanagi', { core: 0 })
  teams.setTeammate(key, 'Yanagi', 0)
  teams.setTargetHit(key, {
    sheet: key,
    name: 'disorderDmgInst_fire',
    dim: 'anomalyDmg',
  })
  const setElapsed = (seconds: number) =>
    teams.setConditional(key, 'anomaly', 'anomTimePassed', key, null, seconds)
  setElapsed(10)
  const { result } = renderHook(() => useEquippedOptTargetValue(), { wrapper })
  const base = result.current!
  expect(base).toBeGreaterThan(0)
  act(() => {
    setElapsed(5)
  })
  expect(result.current).toBe(base)
  act(() => {
    teams.setBonusStat(
      key,
      { qt: 'combat', q: 'dmg_', attribute: 'fire' },
      25,
      false
    )
  })
  expect(result.current).toBeCloseTo(base * 1.25, 8)
  act(() => {
    teams.setConditional(key, 'Yanagi', 'exSpecial_used', 'Yanagi', null, 1)
  })
  expect(result.current).toBeCloseTo(base * 1.25 * (575 / 450), 8)
})

// ZZZ 3.4 char_Aria_gen.json chain.Ultimate100Energy. Delusion Reprise grants
// the whole squad 50 ATK for 30s and replaces the previous instance when
// reactivated. Sunna.json and HakushinData c89ce79
// character/1491.json:701,1569. Lv. 1 with no equipment or Core upgrades grants
// 30% of 108 ATK.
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
    database.teams.setTargetHit(key, {
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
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
  database.teams.setTargetHit('Anby', {
    sheet: 'stat',
    name: 'atk',
    dim: 'final',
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
  const toggle = (name: RegExp) =>
    fireEvent.click(state.view.getByRole('button', { name }))
  const technique = /Delusion Reprise.*50.*ATK.*40s/
  const ultimate = /Delusion Reprise.*50.*ATK.*30s/
  check(0)
  toggle(technique)
  check(50)
  toggle(ultimate)
  check(50)
  state.view.unmount()
  state = open()
  check(50)
  toggle(technique)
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
  const state = openSheet(storage, 'Zhao', 'Anby', undefined, 'Lucia')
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
  manual()
  check(true)
})

// HakushinData c89ce79 character/1491.json:1679. Anby.json, level 1 ATK.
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

// ZZZ 3.4, Anby.json and HakushinData c89ce79
// character/1491.json:1654,1673,1691. Lv. 1 Turbo Volt starts at 95 × 31.2%,
// with 50 Level Factor vs 50 DEF.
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
  teams.setTargetHit('Anby', {
    sheet: 'Anby',
    name: 'BasicAttackTurboVolt_0',
    dim: 'standardDmg',
  })
  teams.setTargetSettings('Anby', { critMode: 'nonCrit' })
  teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)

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

it('shares a stable resolved target across controls and unrelated team edits', async () => {
  await loadTeamSheets(['Anby'], [])
  const { database, wrapper } = setup()
  database.teams.setTargetHit('Anby', {
    sheet: 'stat',
    name: 'pen',
    dim: 'final',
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
    database.teams.setTargetHit('Anby', {
      sheet: 'stat',
      name: 'atk',
      dim: 'final',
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

// 3.4 Sunna.json and HakushinData c89ce79 character/1491.json:1569,1679,1703.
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
  database.teams.setTargetSettings(key, { critMode: 'nonCrit' })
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
  act(() => state.database.teams.setTargetHit(key, choice))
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

// 3.4 stats/Data/Characters/{Jane,Anby}.json. The slot after Remielle's decides.
it('names the next Agent’s attribute on Remielle’s direct hits', async () => {
  const key = 'Remielle'
  await loadTeamSheets([key, 'Jane', 'Anby'], [])
  i18n.addResourceBundle('en', 'char_Remielle_gen', remielle)
  const { database, wrapper } = setup(key)
  database.chars.getOrCreate('Jane')
  database.chars.getOrCreate('Anby')
  database.teams.setTeammate(key, 'Jane', 0)
  database.teams.setTeammate(key, 'Anby', 1)
  const hits = [
    ['BasicAttackLeap_0', '1st-Hit'],
    ['standardDmgInst', 'Damage'],
  ] as const
  const view = render(
    <ThemeProvider theme={theme}>
      {hits.map(([name]) => (
        <header key={name}>
          <OptTargetSelectedLabel
            formulaRef={{ sheet: key, name, dim: 'standardDmg' }}
            inline
          />
        </header>
      ))}
      <CharStatsDisplay />
    </ThemeProvider>,
    { wrapper }
  )
  const check = (attribute: string) => {
    const titles = [...view.container.querySelectorAll('header')]
    const rows = [...view.container.querySelectorAll('li')]
    for (const [index, [, label]] of hits.entries()) {
      expect(titles[index].textContent).toContain(attribute)
      const row = rows.find(
        ({ textContent }) =>
          textContent?.includes(label) && textContent.includes(attribute)
      )
      expect(row, label).toBeDefined()
    }
  }
  await view.findAllByRole('banner', {}, { timeout: 10000 })
  check('Physical')
  await act(async () => {
    database.teams.set(key, {
      teammates: ([key, 'Anby', 'Jane'] as const).map((characterKey) => ({
        characterKey,
      })),
    })
  })
  check('Electric')
})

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
  database.teams.setTargetHit(key, ref)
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
    teams.setTargetHit(key, { sheet: key, name, dim: 'derivedDmg' })
    const store = (condKey: string, value: number) =>
      teams.setConditional(key, key, condKey, key, null, value)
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
  }
)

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
    database.teams.setTargetHit(key, ref)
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
    act(() => reopened.teams.setTargetHit(key, { ...ref, sheet: other }))
    expect(result.current.tag).toBeUndefined()
    expect(result.current.value).toBeUndefined()
  }
)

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
    reopened.teams.setTargetHit('Velina', {
      sheet: 'Velina',
      name: 'windAbloomDmg',
      dim: 'derivedDmg',
    })
  )
  expect(result.current).toBeUndefined()
  act(() =>
    reopened.teams.setConditional(
      'Velina',
      'Velina',
      'windAbloom',
      'Velina',
      null,
      3
    )
  )
  expect(result.current).toBeGreaterThan(0)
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
      <ConditionalsDisplay
        conditional={{
          metadata: { type: 'bool', sheet: 'Anby', name: 'test' },
          label,
        }}
      />
    </ThemeProvider>,
    { wrapper }
  )
  expect(view.getByRole('button', { name: 'Mindscape 0' })).toBeTruthy()
  label.mockClear()
  act(() => {
    database.teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)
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
    database.teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)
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
// (char_Dialyn_gen.json ability), who is the last teammate on Dialyn's page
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
    teams.setConditional(
      'Dialyn',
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
    teams.setTargetHits('Anby', [
      { ref: { sheet: 'stat', name: 'atk', dim: 'final' }, count: 2 },
    ])
    teams.setTargetName('Anby', 'Double')
  })
  expect(result.current === initial).toBe(true)
  act(() => {
    teams.setTeammateOptConfigId('Anby', 'Anby', database.optConfigs.new({}))
  })
  expect(result.current === initial).toBe(true)
  act(() => {
    teams.setBonusStat('Anby', { q: 'atk', qt: 'combat' }, 100, false)
  })
  expect(result.current!.compute(own.final.atk).val).toBeCloseTo(atk + 100)
  act(() => {
    teams.set('Anby', { enemyDef: 800 })
  })
  expect(result.current!.compute(enemy.common.def).val).toBe(800)
  const beforeStun = result.current
  act(() => {
    teams.setConditional('Anby', 'enemy', 'isStunned', 'Anby', null, 1)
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

        <SetConditionalContext.Provider
          value={(sheet, name, src, dst, value) => {
            const owner = sources.find((key) => sheet === key && src === key)
            if (owner && dst === null)
              database.teams.setConditional(
                main,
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

// 3.4 char_Aria_gen.json core, mindscapes. The formulas are checked in
// Aria.test.ts, and this checks that the sheet and Optimize show the same.
it('shows Perfect Pitch Abloom’s bonuses, source and damage on the sheet and in Optimize', async () => {
  await loadTeamSheets(['Aria', 'Anby', 'Billy'], [])
  i18n.addResourceBundle('en', 'char_Aria', ariaLabels)
  i18n.addResourceBundle('en', 'char_Aria_gen', aria)
  i18n.addResourceBundle('en', 'sheet', sheetLabels)
  const storage = new SandboxStorage()
  const { database } = setup('Aria', storage)
  database.chars.set('Aria', { promotion: 5, core: 6, mindscape: 1 })
  const ref = {
    sheet: 'Aria',
    name: 'perfectPitchAbloomDmg',
    dim: 'derivedDmg',
  } as const
  database.teams.setTargetHit('Aria', ref)
  let state = openSheet(storage, 'Aria')
  const reload = () => {
    state.view.unmount()
    state = openSheet(storage, 'Aria')
  }
  const row = (label: string) =>
    state.view.getByText(label).closest('li')!.textContent
  const damage = () => {
    const score = state.score()!
    expect(score).toBeGreaterThan(0)
    expect(row('Perfect Pitch Abloom DMG')).toContain(valueString(score))
    return score
  }
  const unavailable = (reason: string) => {
    expect(state.view.container.textContent).toContain(reason)
    expect(state.view.queryByText('Perfect Pitch Abloom DMG')).toBeNull()
    expect(state.score()).toBeUndefined()
  }
  const moment = { name: /Moment of Delusion active/ }
  const defIgnore = 'Attack and Perfect Pitch Abloom DEF ignore'
  expect(state.view.queryByRole('button', moment)).toBeNull()
  expect(row('Perfect Pitch Abloom CRIT Rate')).toContain('50.5%')
  expect(row('Perfect Pitch Abloom CRIT DMG')).toContain('25%')
  expect(row('Share of original Anomaly DMG')).toContain('415.25%')
  state.database.chars.set('Aria', { mindscape: 2 })
  reload()
  expect(row(defIgnore)).toContain('16%')
  const normal = damage()
  fireEvent.click(state.view.getByRole('button', moment))
  expect(row(defIgnore)).toContain('24%')
  const own = damage()
  expect(own).toBeGreaterThan(normal)

  const { chars, teams } = state.database
  chars.getOrCreate('Anby')
  chars.set('Anby', { promotion: 5, core: 6 })
  act(() => teams.setTeammate('Aria', 'Anby', 0))
  unavailable('Multiple possible sources')
  expect(state.view.container.textContent).toContain(
    'One agent supplies all Anomaly Buildup'
  )
  const source = Number(getCharacterMeta('Anby').id)
  fireEvent.change(state.view.getByLabelText('Perfect Pitch Abloom source'), {
    target: { value: source },
  })
  expect(state.view.container.textContent).toContain('Anby · Electric')
  const shock = damage()
  expect(shock).not.toBeCloseTo(own)
  act(() => chars.set('Anby', { level: 59 }))
  unavailable('different levels')
  act(() => chars.set('Anby', { level: 60, core: 6 }))
  expect(damage()).toBe(shock)

  reload()
  expect(damage()).toBe(shock)
  expect(row(defIgnore)).toContain('24%')
  const saved = state.database.teams.get('Aria')!.frames[0]
  expect(saved.ref).toEqual(ref)
  expect(saved.conditionals).toContainEqual({
    sheet: 'Aria',
    src: 'Aria',
    dst: null,
    condKey: 'abloomContributor',
    condValue: source,
  })
  state.database.chars.getOrCreate('Billy')
  act(() =>
    state.database.teams.set('Aria', {
      teammates: (['Aria', 'Billy', 'Anby'] as const).map((characterKey) => ({
        characterKey,
      })),
    })
  )
  expect(damage()).toBe(shock)
})

it('lists enabled custom bonus stats apart from the default stats', async () => {
  const key = 'Anby'
  addSourceNames()
  await loadTeamSheets([key], [])
  const { database, wrapper } = setup(key)
  database.teams.setTargetSettings(key, {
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
const agentId = (key: CharacterKey) => Number(getCharacterMeta(key).id)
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

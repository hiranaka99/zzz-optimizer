import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacterContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
} from '@genshin-optimizer/zzz/formula-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Suspense } from 'react'
import { beforeAll, expect, it } from 'vitest'
import phoenix from '../../../dm-localization/assets/locales/en/char_Phoenix_gen.json'
import sunna from '../../../dm-localization/assets/locales/en/char_Sunna_gen.json'
import phoenixLabels from '../../../localization/assets/locales/en/char_Phoenix.json'
import labels from '../../../localization/assets/locales/en/char_Sunna.json'
import optimize from '../../../localization/assets/locales/en/page_optimize.json'
import sheet from '../../../localization/assets/locales/en/sheet.json'
import { OptSelector } from './OptSelector'

beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Phoenix', phoenixLabels)
  i18n.addResourceBundle('en', 'char_Phoenix_gen', phoenix)
  i18n.addResourceBundle('en', 'char_Sunna', labels)
  i18n.addResourceBundle('en', 'char_Sunna_gen', sunna)
  i18n.addResourceBundle('en', 'page_optimize', optimize)
  i18n.addResourceBundle('en', 'sheet', sheet)
})

function Score() {
  return <output>{useEquippedOptTargetValue()}</output>
}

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
        <OptSelector />
        <Score />
      </ResolvedOptTargetProvider>
    </CharCalcProvider>
  )
}

function open(database: ZzzDatabase, key: CharacterKey) {
  const character = database.chars.get(key)!
  return render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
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
    teams.setFrame0(key, { critMode: 'nonCrit' })
    teams.setFrameConditional(
      key,
      0,
      'Sunna',
      'focusedCreation',
      'Sunna',
      null,
      1
    )

    const view = open(database, key)
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: /Select an optimization target/ },
        { timeout: 10000 }
      )
    )
    const search = await screen.findByRole(
      'combobox',
      { expanded: true },
      { timeout: 10000 }
    )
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

// #402. Lv1, Core 0, no gear, 0 DEF. Phoenix's Basic Abloom is 225% at Lv1.
// stats/Data/Characters/{Phoenix,Piper}.json supply ATK and AP. Phoenix's Core
// Passive adds 43 AP to their own only (3.4 char_Phoenix_gen.json:223).
it.each([
  ['Phoenix', 'Piper', 126 * 2.25 * 1.61],
  ['Piper', 'Phoenix', 109 * 2.25 * 1.18],
] as const)(
  'picks Phoenix’s Abloom on %s’s page and keeps it after a reload',
  async (key, mate, expected) => {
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
    teams.setFrame0(key, { critMode: 'nonCrit' })
    const set = (setting: string, value: number) =>
      teams.setFrameConditional(
        key,
        0,
        'Phoenix',
        setting,
        'Phoenix',
        null,
        value
      )
    set('basicAbloom', 1)
    set('ultAbloom', 1)
    set('m4Abloom', 1) // Locked at M0

    const view = open(database, key)
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: /Select an optimization target/ },
        { timeout: 10000 }
      )
    )
    await screen.findByRole('combobox', { expanded: true }, { timeout: 10000 })
    const options = screen
      .getAllByRole('option')
      .map((option) => option.textContent)
      .filter((name) => name.includes('Phoenix'))
    expect(options).toEqual([
      'Phoenix: Basic Attack Abloom DMG',
      'Phoenix: Ultimate Abloom DMG',
    ])
    fireEvent.click(screen.getByRole('option', { name: options[0] }))

    const label = /^Target Phoenix: Basic Attack Abloom DMG/
    const score = () => Number(screen.getByRole('status').textContent)
    const picked = score()
    expect(screen.getByRole('button', { name: label })).toBeTruthy()
    expect(picked).toBeCloseTo(expected)
    view.unmount()

    const saved = new ZzzDatabase(1, storage)
    expect(saved.teams.get(key)?.frames[0].ref).toEqual({
      sheet: 'Phoenix',
      name: 'basicAbloomDmg',
      dim: 'anomalyDmg',
    })
    open(saved, key)
    expect(screen.getByRole('button', { name: label })).toBeTruthy()
    expect(score()).toBe(picked)

    // Without the trigger the target stays saved, but there is nothing to score
    act(() =>
      saved.teams.setFrameConditional(
        key,
        0,
        'Phoenix',
        'basicAbloom',
        'Phoenix',
        null,
        0
      )
    )
    expect(
      screen.getByRole('button', { name: /Unavailable.*Basic Attack Abloom/ })
    ).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('')
  },
  20000
)

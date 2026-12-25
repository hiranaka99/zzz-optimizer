import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  getTeamEnemy,
  getTeamTarget,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTargetSetting,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import {
  CharCalcProvider,
  useSetConditionals,
} from '@genshin-optimizer/zzz/formula-ui'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { ThemeProvider } from '@mui/material'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Suspense } from 'react'
import { beforeAll, describe, expect, it } from 'vitest'
import pageLabels from '../../localization/assets/locales/en/page_optimize.json'
import { BonusStatsSection } from './BonusStats'
import { EnemyStatsSection } from './EnemyStats'

beforeAll(() => {
  i18n.addResourceBundle('en', 'page_optimize', pageLabels)
})

function Wrapper({ children }: { children: ReactNode }) {
  const character = useCharacter('Anby')!
  const team = useTeam('Anby')!
  const conditionals = useTargetSetting('Anby', 'conditionals')
  const set = useSetConditionals('Anby')
  return (
    <CharacterContext.Provider value={character}>
      <TagContext.Provider
        value={{ src: 'Anby', dst: 'Anby', preset: 'preset0' }}
      >
        <CharCalcProvider
          character={character}
          team={team}
          wengineId={character.equippedWengine}
          discIds={character.equippedDiscs}
        >
          <ConditionalValuesContext.Provider value={conditionals}>
            <SetConditionalContext.Provider
              value={(sheet, condKey, src, dst, condValue) =>
                set([{ sheet, condKey, src, dst, condValue }])
              }
            >
              {children}
            </SetConditionalContext.Provider>
          </ConditionalValuesContext.Provider>
        </CharCalcProvider>
      </TagContext.Provider>
    </CharacterContext.Provider>
  )
}

async function renderSection(ui: ReactNode, readyButton: string) {
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Anby')
  render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider
        value={{ database, databases: [database], setDatabase: () => {} }}
      >
        <Suspense fallback={null}>
          <Wrapper>{ui}</Wrapper>
        </Suspense>
      </DatabaseContext.Provider>
    </ThemeProvider>
  )
  await screen.findByRole('button', { name: readyButton })
  return { database }
}

function setFieldValue(input: HTMLInputElement, value: string) {
  fireEvent.change(input, { target: { value } })
  fireEvent.blur(input)
}

describe('EnemyStatsSection', () => {
  const addStat = (label: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'Add enemy stat' }))
    fireEvent.click(screen.getByRole('menuitem', { name: label }))
  }

  it('adds a second row for the same stat without resetting the existing row', async () => {
    const { database } = await renderSection(
      <EnemyStatsSection />,
      'Add enemy stat'
    )

    addStat(/^RES%$/)
    const first = screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(first).toHaveLength(1)
    setFieldValue(first[0], '20')
    expect(first[0].value).toBe('20')

    // Choosing RES again adds a second row and leaves the first row at 20%.
    addStat(/^RES%$/)
    const both = screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(both).toHaveLength(2)
    expect(both.map((el) => el.value)).toEqual(['20', '0'])
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'res_' }, value: 20 },
      { tag: { q: 'res_' }, value: 0 },
    ])

    // Editing the second row's Attribute and value keeps the first row intact.
    const attrButtons = screen.getAllByRole('button', { name: 'No Attribute' })
    expect(attrButtons).toHaveLength(2)
    fireEvent.click(attrButtons[1])
    fireEvent.click(screen.getByRole('menuitem', { name: 'Fire' }))
    setFieldValue(
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')[1],
      '-20'
    )
    expect(
      screen
        .getAllByPlaceholderText<HTMLInputElement>('Stat Value')
        .map((el) => el.value)
    ).toEqual(['20', '-20'])
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'res_' }, value: 20 },
      { tag: { q: 'res_', attribute: 'fire' }, value: -20 },
    ])

    // Deleting the first row leaves only the Fire row.
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Delete Enemy Stat' })[0]
    )
    const remaining =
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].value).toBe('-20')
    expect(screen.getByRole('button', { name: 'Fire' })).toBeTruthy()
  })

  it('keeps the remaining value when deleting the first of two identical rows', async () => {
    await renderSection(<EnemyStatsSection />, 'Add enemy stat')

    addStat(/^RES%$/)
    setFieldValue(
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')[0],
      '20'
    )
    addStat(/^RES%$/)
    setFieldValue(
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')[1],
      '10'
    )

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Delete Enemy Stat' })[0]
    )
    const remaining =
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].value).toBe('10')
  })
})

describe('BonusStatsSection', () => {
  const addStat = (label: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'Add bonus stat' }))
    fireEvent.click(screen.getByRole('menuitem', { name: label }))
  }

  it('adds a second row for the same stat without resetting the existing row', async () => {
    const { database } = await renderSection(
      <BonusStatsSection />,
      'Add bonus stat'
    )

    addStat(/^DMG Bonus%$/)
    setFieldValue(
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')[0],
      '25'
    )

    addStat(/^DMG Bonus%$/)
    const both = screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(both).toHaveLength(2)
    expect(both.map((el) => el.value)).toEqual(['25', '0'])

    const attrButtons = screen.getAllByRole('button', { name: 'No Attribute' })
    fireEvent.click(attrButtons[1])
    fireEvent.click(screen.getByRole('menuitem', { name: 'Fire' }))
    setFieldValue(
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')[1],
      '15'
    )
    expect(
      getTeamTarget(database.teams.get('Anby')!).settings.bonusStats
    ).toEqual([
      { tag: { q: 'dmg_', qt: 'combat' }, value: 25, disabled: false },
      {
        tag: { q: 'dmg_', qt: 'combat', attribute: 'fire' },
        value: 15,
        disabled: false,
      },
    ])

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Delete Bonus Stat' })[0]
    )
    const remaining =
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(remaining).toHaveLength(1)
    expect(remaining[0].value).toBe('15')
  })
})

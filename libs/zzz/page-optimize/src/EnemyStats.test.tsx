import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import {
  allAttributeAnomalyKeys,
  allAttributeKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  getTeamEnemy,
  getTeamTarget,
  type TeamEnemyStat,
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
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Suspense } from 'react'
import { beforeAll, describe, expect, it } from 'vitest'
import { testDatabaseContext } from '../../../../tools/testing/testDatabaseContext'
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

async function renderSection(
  ui: ReactNode,
  readyButton: string,
  enemyStats?: TeamEnemyStat[]
) {
  const database = new ZzzDatabase(1, new SandboxStorage())
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Anby')
  if (enemyStats) {
    const enemy = getTeamEnemy(database.teams.get('Anby')!)
    database.teams.setEnemy('Anby', { ...enemy, enemyStats })
  }
  render(
    <ThemeProvider theme={theme}>
      <DatabaseContext.Provider value={testDatabaseContext(database)}>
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

    // Editing the second row's Attribute moves it into the compact RES table
    // while keeping the first No-Attribute row intact.
    const attrButtons = screen.getAllByRole('button', {
      name: 'RES attribute: No attribute',
    })
    expect(attrButtons).toHaveLength(2)
    fireEvent.click(attrButtons[1])
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(
      allAttributeKeys.length + 1
    )
    expect(
      screen.getByRole('menuitemradio', { checked: true }).textContent
    ).toBe('No attribute')
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Fire' }))
    const fireRes = screen.getByLabelText<HTMLInputElement>('Fire RES%')
    expect(fireRes.value).toBe('0')
    setFieldValue(fireRes, '-20')
    expect(fireRes.value).toBe('-20')
    expect(
      screen
        .getAllByPlaceholderText<HTMLInputElement>('Stat Value')
        .map((el) => el.value)
    ).toEqual(['20'])
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'res_' }, value: 20 },
      { tag: { q: 'res_', attribute: 'fire' }, value: -20 },
    ])

    // Deleting the first row leaves only the Fire row in the compact table.
    fireEvent.click(screen.getByRole('button', { name: 'Delete Enemy Stat' }))
    expect(screen.queryAllByPlaceholderText('Stat Value')).toHaveLength(0)
    expect(screen.getByLabelText<HTMLInputElement>('Fire RES%').value).toBe(
      '-20'
    )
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

  it('shows per-Attribute RES entries in one compact table with one row per Attribute', async () => {
    // Same 12 per-Attribute RES entries as Ye Shiyuan the Thrall
    const thrallStats: TeamEnemyStat[] = [
      { tag: { q: 'res_', attribute: 'electric' }, value: 40 },
      { tag: { q: 'dazeRes_', attribute: 'electric' }, value: 20 },
      { tag: { q: 'anomBuildupRes_', attribute: 'electric' }, value: 20 },
      ...(['res_', 'dazeRes_', 'anomBuildupRes_'] as const).flatMap((q) =>
        (['physical', 'ice', 'wind'] as const).map((attribute) => ({
          tag: { q, attribute },
          value: -20,
        }))
      ),
    ]
    await renderSection(<EnemyStatsSection />, 'Add enemy stat', thrallStats)

    // No separate stat cards for per-Attribute RES entries.
    expect(screen.queryAllByPlaceholderText('Stat Value')).toHaveLength(0)

    const table = screen.getByRole('table', { name: 'Enemy RES by Attribute' })
    const rows = within(table).getAllByRole('row')
    // 1 header row + 4 Attribute rows in allAttributeKeys order.
    expect(rows).toHaveLength(5)
    expect(
      rows.slice(1).map((row) => within(row).getByRole('rowheader').textContent)
    ).toEqual(['Electric', 'Ice', 'Physical', 'Wind'])

    expect(
      within(table).getByLabelText<HTMLInputElement>('Electric RES%').value
    ).toBe('40')
    expect(
      within(table).getByLabelText<HTMLInputElement>('Electric Daze RES%').value
    ).toBe('20')
    expect(
      within(table).getByLabelText<HTMLInputElement>(
        'Electric Anomaly Buildup RES%'
      ).value
    ).toBe('20')
    expect(
      within(table).getByLabelText<HTMLInputElement>('Ice RES%').value
    ).toBe('-20')
    expect(
      within(table).getByLabelText<HTMLInputElement>('Physical Daze RES%').value
    ).toBe('-20')
    expect(
      within(table).getByLabelText<HTMLInputElement>(
        'Wind Anomaly Buildup RES%'
      ).value
    ).toBe('-20')
  })

  it('edits, adds to blank cells, clears cells, and removes a row cleanly', async () => {
    const { database } = await renderSection(
      <EnemyStatsSection />,
      'Add enemy stat',
      [
        { tag: { q: 'res_', attribute: 'fire' }, value: 20 },
        { tag: { q: 'res_', attribute: 'ice' }, value: -20 },
        { tag: { q: 'resRed_', attribute: 'fire' }, value: 15 },
      ]
    )

    const fireRes = screen.getByLabelText<HTMLInputElement>('Fire RES%')
    const fireDaze = screen.getByLabelText<HTMLInputElement>('Fire Daze RES%')
    const fireBuildup = screen.getByLabelText<HTMLInputElement>(
      'Fire Anomaly Buildup RES%'
    )
    expect(fireRes.value).toBe('20')
    expect(fireDaze.value).toBe('')
    expect(fireBuildup.value).toBe('')

    // Entering a value in a blank cell adds that stat.
    setFieldValue(fireDaze, '-20')
    expect(fireDaze.value).toBe('-20')
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toContainEqual(
      { tag: { q: 'dazeRes_', attribute: 'fire' }, value: -20 }
    )

    // Typing 0 into a blank cell does not add a redundant entry.
    setFieldValue(fireBuildup, '0')
    expect(fireBuildup.value).toBe('')
    expect(
      getTeamEnemy(database.teams.get('Anby')!).enemyStats.some(
        ({ tag }) => tag.q === 'anomBuildupRes_' && tag.attribute === 'fire'
      )
    ).toBe(false)

    // Invalid input reverts cleanly to the stored value.
    setFieldValue(fireRes, '-')
    expect(fireRes.value).toBe('20')

    // Editing an existing cell updates it in place (including 0).
    setFieldValue(fireRes, '0')
    expect(fireRes.value).toBe('0')
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toContainEqual(
      { tag: { q: 'res_', attribute: 'fire' }, value: 0 }
    )

    // Clearing an existing cell removes only that entry, keeping Fire Daze RES.
    setFieldValue(fireRes, '')
    expect(fireRes.value).toBe('')
    expect(
      getTeamEnemy(database.teams.get('Anby')!).enemyStats.some(
        ({ tag }) => tag.q === 'res_' && tag.attribute === 'fire'
      )
    ).toBe(false)
    expect(fireDaze.value).toBe('-20')

    // Removing the Fire row removes Fire RES entries in one write, leaving Ice
    // and the player's Fire RES Reduction debuff untouched.
    fireEvent.click(screen.getByRole('button', { name: 'Remove Fire RES' }))
    expect(screen.queryByLabelText('Fire Daze RES%')).toBeNull()
    expect(screen.getByLabelText<HTMLInputElement>('Ice RES%').value).toBe(
      '-20'
    )
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'res_', attribute: 'ice' }, value: -20 },
      { tag: { q: 'resRed_', attribute: 'fire' }, value: 15 },
    ])

    // Removing the last row hides the table completely.
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ice RES' }))
    expect(
      screen.queryByRole('table', { name: 'Enemy RES by Attribute' })
    ).toBeNull()
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'resRed_', attribute: 'fire' }, value: 15 },
    ])
  })

  it('keeps non-Attribute RES, other enemy stats, and duplicate (q, attribute) rows editable', async () => {
    const { database } = await renderSection(
      <EnemyStatsSection />,
      'Add enemy stat',
      [
        { tag: { q: 'res_', attribute: 'fire' }, value: 20 },
        { tag: { q: 'res_', attribute: 'fire' }, value: 20 },
        { tag: { q: 'res_' }, value: 10 },
        { tag: { q: 'defRed_' }, value: 25 },
        { tag: { q: 'resRed_', attribute: 'electric' }, value: 15 },
      ]
    )

    // First Fire RES sits in the table; duplicate Fire RES, No-Attribute RES,
    // DEF Reduction, and Electric RES Reduction stay editable below it.
    expect(screen.getByLabelText<HTMLInputElement>('Fire RES%').value).toBe(
      '20'
    )
    const otherInputs =
      screen.getAllByPlaceholderText<HTMLInputElement>('Stat Value')
    expect(otherInputs.map((el) => el.value)).toEqual(['20', '10', '25', '15'])

    expect(
      screen.getByRole('button', { name: 'RES Reduction attribute: Electric' })
    ).toBeTruthy()

    // Clearing the table cell promotes the identical duplicate into the table
    // and keeps its displayed value synced at 20.
    setFieldValue(screen.getByLabelText<HTMLInputElement>('Fire RES%'), '')
    expect(screen.getByLabelText<HTMLInputElement>('Fire RES%').value).toBe(
      '20'
    )
    expect(
      screen
        .getAllByPlaceholderText<HTMLInputElement>('Stat Value')
        .map((el) => el.value)
    ).toEqual(['10', '25', '15'])
    expect(getTeamEnemy(database.teams.get('Anby')!).enemyStats).toEqual([
      { tag: { q: 'res_', attribute: 'fire' }, value: 20 },
      { tag: { q: 'res_' }, value: 10 },
      { tag: { q: 'defRed_' }, value: 25 },
      { tag: { q: 'resRed_', attribute: 'electric' }, value: 15 },
    ])
  })
})

describe('BonusStatsSection', () => {
  const addStat = (label: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'Add bonus stat' }))
    fireEvent.click(screen.getByRole('menuitem', { name: label }))
  }

  it('keeps the bonus value type when clearing its attribute', async () => {
    const { database } = await renderSection(
      <BonusStatsSection />,
      'Add bonus stat'
    )
    addStat(/^DMG Bonus%$/)
    const open = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }))
    const pick = (name: string) =>
      fireEvent.click(screen.getByRole('menuitemradio', { name }))
    const input = screen.getByLabelText('DMG Bonus%')
    open('DMG Bonus value type: Combat')
    expect(screen.queryByRole('menuitemradio', { name: 'Final' })).toBeNull()
    pick('Base')
    open('DMG Bonus attribute: No attribute')
    pick('Fire')
    open('DMG Bonus attribute: Fire')
    expect(
      screen.getByRole('menuitemradio', { checked: true }).textContent
    ).toBe('Fire')
    pick('No attribute')
    expect(screen.getByLabelText('DMG Bonus%')).toBe(input)
    expect(
      getTeamTarget(database.teams.get('Anby')!).settings.bonusStats[0].tag
    ).toStrictEqual({ q: 'dmg_', qt: 'base' })
  })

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

    const attrButtons = screen.getAllByRole('button', {
      name: 'DMG Bonus attribute: No attribute',
    })
    fireEvent.click(attrButtons[1])
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(
      allAttributeAnomalyKeys.length + 1
    )
    expect(
      screen.getByRole('menuitemradio', { checked: true }).textContent
    ).toBe('No attribute')
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Fire' }))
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

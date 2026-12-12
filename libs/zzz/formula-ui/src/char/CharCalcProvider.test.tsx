import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import { enemy, own } from '@genshin-optimizer/zzz/formula'
import { theme } from '@genshin-optimizer/zzz/theme'
import {
  CompactDiscCard,
  CompactWengineCard,
  statHighlightScope,
} from '@genshin-optimizer/zzz/ui'
import { ThemeProvider } from '@mui/material'
import {
  act,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react'
import { Profiler, type ReactNode, Suspense } from 'react'
import { expect, it, vi } from 'vitest'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'
import { CharCalcProvider } from './CharCalcProvider'
import { CharStatsDisplay } from './CharStatsDisplay'

function setup() {
  const database = new ZzzDatabase(1, new SandboxStorage())
  const character = database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Anby')
  const tag = { src: 'Anby', dst: 'Anby', preset: 'preset0' } as const
  function TeamProvider({ children }: { children: ReactNode }) {
    const team = useTeam('Anby')!
    return (
      <CharCalcProvider
        character={character}
        team={team}
        wengineId={character.equippedWengine}
        discIds={character.equippedDiscs}
      >
        {children}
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

it('highlights matching stats across gear and the stat list without a React commit', async () => {
  const { database, wrapper, character } = setup()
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
            <CompactWengineCard wengineId={wengineId} />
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

import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { DatabaseContext, useTeam } from '@genshin-optimizer/zzz/db-ui'
import { enemy, own } from '@genshin-optimizer/zzz/formula'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it } from 'vitest'
import { useCharCatalogRows, useZzzCalcContext } from '../hooks'
import { CharCalcProvider } from './CharCalcProvider'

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
          <TeamProvider>{children}</TeamProvider>
        </TagContext.Provider>
      </DatabaseContext.Provider>
    )
  }
  return { database, wrapper }
}

it('shares live catalog rows across consumers only for the same calculator and agent', () => {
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
  expect(second.result.current === stats).toBe(false)
})

it('preserves the calculator across target and config edits, and applies combat changes', () => {
  const { database, wrapper } = setup()
  const { teams } = database
  const { result } = renderHook(useZzzCalcContext, { wrapper })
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

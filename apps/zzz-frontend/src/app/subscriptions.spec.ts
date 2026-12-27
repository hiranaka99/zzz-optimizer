import { SandboxStorage } from '@genshin-optimizer/common/database'
import {
  useDataEntryBase,
  useDataManagerEntries,
  useDataManagerKeys,
  useDataManagerSize,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import {
  importZOOD,
  initialWengine,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

it('observes complete collection snapshots after a bulk load and clear', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const { wengines } = db
  const { result } = renderHook(() => ({
    keys: useDataManagerKeys(wengines),
    values: useDataManagerValues(wengines),
    entries: useDataManagerEntries(wengines),
  }))
  const snapshots: number[] = []
  wengines.followStore(() => snapshots.push(wengines.values.length))
  const engine = initialWengine('DemaraBatteryMarkII')
  act(() => {
    importZOOD(
      db,
      {
        ...db.exportZOOD(),
        wengines: [
          { ...engine, id: 'zzz_wengine_1' },
          { ...engine, id: 'zzz_wengine_2', lock: true },
        ],
      },
      false,
      false
    )
  })
  const loaded = result.current
  expect(loaded.keys).toEqual(['zzz_wengine_1', 'zzz_wengine_2'])
  expect(loaded.values.map((v) => v.lock)).toEqual([false, true])
  act(() => wengines.clear())
  expect(result.current).toEqual({ keys: [], values: [], entries: [] })
  expect(loaded.entries).toHaveLength(2)
  expect(snapshots).toEqual([2, 0])
})

it('tracks hydrated inventory counts through edits and clears without listing keys', () => {
  const storage = new SandboxStorage()
  const engine = initialWengine('DemaraBatteryMarkII')
  const id = new ZzzDatabase(1, storage).wengines.new(engine)
  const { wengines } = new ZzzDatabase(1, storage)
  const keys = vi.spyOn(wengines, 'keys', 'get')
  const { result } = renderHook(() => ({ size: useDataManagerSize(wengines) }))
  const initial = result.current
  expect(initial.size).toBe(1)
  act(() => {
    wengines.set(id, { lock: true })
  })
  expect(result.current).toBe(initial)
  act(() => {
    wengines.set('zzz_wengine_2', engine)
  })
  expect(result.current.size).toBe(2)
  act(() => {
    wengines.remove(id)
  })
  expect(result.current.size).toBe(1)
  act(() => wengines.clear())
  expect(result.current.size).toBe(0)
  expect(keys).not.toHaveBeenCalled()
})

it('follows the new inventory after switching between slots with the same count', () => {
  const first = new ZzzDatabase(1, new SandboxStorage())
  const second = new ZzzDatabase(2, new SandboxStorage())
  const { result, rerender } = renderHook(useDataManagerSize, {
    initialProps: first.wengines,
  })
  rerender(second.wengines)
  act(() => {
    second.wengines.new(initialWengine('DemaraBatteryMarkII'))
  })
  expect(result.current).toBe(1)
})

it('keeps the selected Optimize agent stable across unrelated metadata edits', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  const { result } = renderHook(() => ({
    agent: useDataEntryBase(db.dbMeta, (meta) => meta.optCharKey),
  }))
  expect(result.current.agent).toBeUndefined()
  act(() => {
    db.dbMeta.set({ optCharKey: 'Anby' })
  })
  const selected = result.current
  expect(selected.agent).toBe('Anby')
  act(() => {
    db.dbMeta.set({ lastEdit: 123, name: 'Updated' })
  })
  expect(result.current).toBe(selected)
  act(() => {
    db.dbMeta.set({ optCharKey: undefined })
  })
  expect(result.current.agent).toBeUndefined()
})

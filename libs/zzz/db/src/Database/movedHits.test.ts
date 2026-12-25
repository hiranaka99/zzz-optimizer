import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { zzzSource } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { importZOOD } from './upload'

// A made-up table, so these tests do not depend on which Agents moved.
vi.mock('./movedHits', () => ({
  movedHits: { Anby: { BasicAttackTurboVolt: { 1: 2, 2: 0 } } },
}))

const hit = (name: string, sheet = 'Anby') => ({
  sheet,
  name,
  dim: 'dazeBuildup',
})
const team = (refs: unknown[], key = 'Anby') => ({
  teammates: [{ characterKey: key }],
  frames: refs.map((ref) => ({ ref })),
})
const listKey = 'zzz_generatedBuildList_run'

/** Loads teams and generated builds saved in DB version 5. */
function load(from: 'storage' | 'export', refs: unknown[], target: unknown) {
  const storage = createTestSandboxStorage()
  const list = { builds: [], buildDate: 1, target }
  if (from === 'storage') {
    storage.setDBVersion(5)
    storage.set('zzz_team_Anby', team(refs))
    storage.set(listKey, list)
  } else
    importZOOD(
      new ZzzDatabase(1, storage),
      {
        format: 'ZOD',
        dbVersion: 5,
        source: zzzSource,
        version: 1,
        teams: [{ id: 'Anby', ...team(refs) }],
        generatedBuildList: [{ id: listKey, ...list }],
      } as Parameters<typeof importZOOD>[1],
      false,
      false
    )
  const database = new ZzzDatabase(1, storage)
  database.enableFormulaValidation(validation)
  return { storage, database }
}

it.each(['storage', 'export'] as const)(
  'moves saved hits once when loading a version 5 %s',
  (from) => {
    const refs = [
      hit('BasicAttackTurboVolt_0'),
      hit('BasicAttackTurboVolt_1'),
      hit('BasicAttackTurboVolt_2'),
      hit('BasicAttackThunderbolt_0'),
      { sheet: 'stat', name: 'atk', dim: 'final' },
      undefined,
    ]
    const { storage, database } = load(
      from,
      refs,
      hit('BasicAttackTurboVolt_1')
    )
    const moved = [
      refs[0],
      hit('BasicAttackTurboVolt_2'),
      hit('BasicAttackTurboVolt_0'),
      ...refs.slice(3),
    ]
    const frames = (db: ZzzDatabase) =>
      db.teams.get('Anby')?.frames.map(({ ref }) => ref)
    expect(frames(database)).toEqual(moved)
    expect(database.generatedBuildList.get(listKey)?.target).toEqual(moved[1])

    const reloaded = new ZzzDatabase(1, storage)
    expect(frames(reloaded)).toEqual(moved)
    expect(reloaded.generatedBuildList.get(listKey)?.target).toEqual(moved[1])
  }
)

it('skips malformed targets', () => {
  const { database } = load(
    'storage',
    [null, 'bad', { sheet: 'Anby' }, hit('BasicAttackTurboVolt_1', 'toString')],
    { sheet: 'Anby', name: 1 }
  )
  expect(database.generatedBuildList.get(listKey)?.target).toBeUndefined()
})

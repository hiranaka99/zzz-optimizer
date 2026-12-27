import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { expect, onTestFinished, vi } from 'vitest'
import { zzzSource } from '../Interfaces'
import { ZzzDatabase } from './Database'
import { currentDBVersion } from './migrate'
import { importZOOD, previewZOOD } from './upload'

export const newDatabase = () => new ZzzDatabase(1, createTestSandboxStorage())

/** An upload as parsed from JSON, so it can hold values the types rule out. */
export function upload(data: object, source: string = zzzSource) {
  return JSON.parse(
    JSON.stringify({
      format: 'ZOD',
      dbVersion: currentDBVersion,
      version: 1,
      source,
      ...data,
    })
  )
}

/** The rows of a file in which Anby's squad uses these saved results. */
export function squadWithResults(
  results: { id: string } & Record<string, unknown>
) {
  const optConfigId = 'zzz_optConfig_0'
  return {
    generatedBuildList: [results],
    optConfigs: [{ id: optConfigId, generatedBuildListId: results.id }],
    teams: [{ id: 'Anby', teammates: [{ characterKey: 'Anby', optConfigId }] }],
  }
}

export const file = (db: ZzzDatabase, more: object = {}) =>
  JSON.parse(JSON.stringify({ ...db.exportZOOD(), ...more }))

/** The export as it would be written to a file, without the last edit. */
export function content(db: ZzzDatabase) {
  const { dbMeta, ...rest } = file(db)
  const { lastEdit, ...meta } = dbMeta
  return { ...rest, dbMeta: meta }
}

/** The content without the order of the discs. */
export function unordered(db: ZzzDatabase) {
  const data = content(db)
  data.discs.sort((a: { id: string }, b: { id: string }) =>
    a.id < b.id ? -1 : 1
  )
  return data
}

/** Two runs of an import then give their new discs the same date. */
export function stopClock() {
  vi.useFakeTimers({ toFake: ['Date'] })
  onTestFinished(() => {
    vi.useRealTimers()
  })
}

export type UploadOptions = { keep?: boolean; ignoreDups?: boolean }

/** Imports the file, and checks that the preview and a reload agree with it. */
export function importWithPreview(
  db: ZzzDatabase,
  file: Parameters<typeof importZOOD>[1],
  { keep = false, ignoreDups = false }: UploadOptions = {}
) {
  // Otherwise each would give new discs a date of its own.
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now())
  const { importedDatabase, importResult } = previewZOOD(
    db,
    file,
    keep,
    ignoreDups
  )
  const result = importZOOD(db, file, keep, ignoreDups)
  clock.mockRestore()
  expect(result).toEqual(importResult)
  expect(content(importedDatabase)).toEqual(content(db))
  // Only confirming a preview saves the order of the discs.
  expect(unordered(new ZzzDatabase(1, db.storage))).toEqual(unordered(db))
  return { importedDatabase, importResult }
}

export function importFile(...args: Parameters<typeof importWithPreview>) {
  return importWithPreview(...args).importResult
}

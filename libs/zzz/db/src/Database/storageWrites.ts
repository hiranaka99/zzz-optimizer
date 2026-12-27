import type { DBStorage } from '@genshin-optimizer/common/database'

/** Restore in reverse order. A failed restore must not strand earlier writes. */
export function rollback(undo: (() => void)[]) {
  const errors: unknown[] = []
  while (undo.length) {
    try {
      undo.pop()!()
    } catch (error) {
      errors.push(error)
    }
  }
  return errors
}

function put(storage: DBStorage, key: string, value: string | undefined) {
  if (value === undefined) storage.remove(key)
  else storage.setString(key, value)
}

/** A different value now belongs to another writer. */
export function restoreEntry(
  storage: DBStorage,
  key: string,
  written: string | undefined,
  previous: string | undefined
) {
  if (storage.getString(key) === written) put(storage, key, previous)
}

/** Write a serialized entry and record its inverse only after a successful change. */
export function writeEntry(
  storage: DBStorage,
  key: string,
  value: string | undefined,
  undo: (() => void)[],
  previous = storage.getString(key)
) {
  if (previous === value) return false
  put(storage, key, value)
  undo.push(() => restoreEntry(storage, key, value, previous))
  return true
}

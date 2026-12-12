import { existsSync, readFileSync } from 'node:fs'
import { DM_PATH, HAKUSHIN_PATH } from './consts'

/** Load a data map on first use and share it for the generator process. */
export function cached<T extends object>(load: () => T) {
  let data: T | undefined
  return () => (data ??= load())
}

export function readDMJSON(path: string) {
  const fullPath = `${DM_PATH}/${path}`
  if (!existsSync(fullPath)) throw `File not found :${fullPath}`
  return readFileSync(fullPath).toString()
}

export function readHakushinJSON(path: string) {
  const fullPath = `${HAKUSHIN_PATH}/${path}`
  if (!existsSync(fullPath)) throw `File not found :${fullPath}`
  return readFileSync(fullPath).toString()
}

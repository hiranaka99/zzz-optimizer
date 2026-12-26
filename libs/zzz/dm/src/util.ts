import { readFileSync } from 'node:fs'
import { HAKUSHIN_PATH } from './consts'

/** Load a data map on first use and share it for the generator process. */
export function cached<T extends object>(load: () => T) {
  let data: T | undefined
  return () => (data ??= load())
}

export function readHakushinJSON(path: string) {
  return readFileSync(`${HAKUSHIN_PATH}/${path}`, 'utf8')
}

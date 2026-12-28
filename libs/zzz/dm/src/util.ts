import { readFileSync } from 'node:fs'
import { isIn, nameToKey } from '@genshin-optimizer/common/util'
import { HAKUSHIN_PATH } from './consts'

/** Load a data map on first use and share it for the generator process. */
export function cached<T extends object>(load: () => T) {
  let data: T | undefined
  return () => (data ??= load())
}

export function readHakushinJSON(path: string) {
  return readFileSync(`${HAKUSHIN_PATH}/${path}`, 'utf8')
}

/** Report new IDs for review, but load details only for supported keys. */
export function readIdMap<Key extends string>(
  file: string,
  keys: readonly Key[],
  skip: (key: string) => boolean
) {
  const rows: Record<string, { EN?: string | { name: string } }> = JSON.parse(
    readHakushinJSON(file)
  )
  const all: Record<string, string> = {}
  const supported = new Map<string, Key>()
  const missing = new Set(keys)
  for (const [id, { EN }] of Object.entries(rows)) {
    if (!EN) continue
    const key = nameToKey(typeof EN === 'string' ? EN : EN.name)
    if (!key || skip(key)) continue
    all[id] = key
    if (!isIn(keys, key)) continue
    if (!missing.delete(key))
      throw new Error(`${file}: multiple IDs for ${key}`)
    supported.set(id, key)
  }
  if (missing.size)
    throw new Error(`${file}: missing IDs for ${[...missing].join(', ')}`)
  return { all, supported }
}

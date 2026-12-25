import type {
  BangbooKey,
  CharacterKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'

type Pending = Promise<unknown> | undefined
type TeamLoader = (
  characters: readonly CharacterKey[],
  engines: readonly WengineKey[],
  bangboos?: readonly BangbooKey[]
) => Pending

/** Leave warm reads synchronous so they never suspend a render. */
export function teamSheetLoader(
  character: (key: CharacterKey) => Pending,
  engine: (key: WengineKey) => Pending,
  bangboo: (key: BangbooKey) => Pending,
  prerequisite?: TeamLoader
): TeamLoader {
  return (characters, engines, bangboos = []) => {
    const pending = new Set<Promise<unknown>>()
    const base = prerequisite?.(characters, engines, bangboos)
    if (base) pending.add(base)
    for (const key of characters) {
      const request = character(key)
      if (request) pending.add(request)
    }
    for (const key of engines) {
      const request = engine(key)
      if (request) pending.add(request)
    }
    for (const key of bangboos) {
      const request = bangboo(key)
      if (request) pending.add(request)
    }
    return pending.size > 1
      ? Promise.all(pending)
      : pending.values().next().value
  }
}

/** Share requests across concurrent renders. A warm read is synchronous. */
export function sheetLoader<K extends string, S>(
  load: (key: K) => Promise<{ default: S }>,
  onLoad: (key: K, sheet: S) => void
) {
  const sheets: Partial<Record<K, S>> = {}
  const requests = new Map<K, Promise<void>>()
  const errors = new Map<K, unknown>()
  function request(key: K) {
    if (sheets[key]) return
    if (errors.has(key)) throw errors.get(key)
    let pending = requests.get(key)
    if (!pending) {
      pending = load(key).then(
        (module) => {
          sheets[key] = module.default
          onLoad(key, module.default)
        },
        (error) => {
          errors.set(key, error)
          throw error
        }
      )
      requests.set(key, pending)
    }
    return pending
  }
  function reset() {
    for (const key of Object.keys(sheets) as K[]) delete sheets[key]
    requests.clear()
    errors.clear()
  }
  return { sheets, request, reset }
}

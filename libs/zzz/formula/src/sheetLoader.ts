/** Share requests across concurrent renders. A warm read is synchronous. */
export function sheetLoader<K extends string, S>(
  load: (key: K) => Promise<{ default: S }>,
  onLoad: () => void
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
          onLoad()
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
  return { sheets, request }
}

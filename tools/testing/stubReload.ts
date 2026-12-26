import { vi } from 'vitest'

/** Counts the reloads that are requested, since jsdom can't do them. */
export function stubReload() {
  const reload = vi.fn()
  const address = location
  vi.stubGlobal(
    'location',
    new Proxy({} as Location, {
      get: (_, key) => {
        if (key === 'reload') return reload
        const value = Reflect.get(address, key, address)
        return typeof value === 'function' ? value.bind(address) : value
      },
      set: (_, key, value) => Reflect.set(address, key, value, address),
    })
  )
  return reload
}
